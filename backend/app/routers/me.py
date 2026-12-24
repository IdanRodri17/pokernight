"""Personal bankroll entries (Phase 1B, step 1B.1).

A user's manually-logged games (played elsewhere, not through a group session).
Every endpoint is scoped to the authenticated user resolved from the API JWT —
a user can never see or touch another user's entries (not-owner -> 404, so row
existence isn't leaked). Money is integer minor units.
"""
import csv
import io
import uuid
from collections import defaultdict
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.group import Group
from app.models.personal_entry import PersonalEntry
from app.models.session import STATUS_CLOSED, BuyIn, GameSession, SessionPlayer
from app.models.user import User
from app.schemas import (
    BankrollLocation,
    BankrollOut,
    BankrollPoint,
    BankrollTimelineItem,
    PersonalEntryCreate,
    PersonalEntryOut,
    PersonalEntryUpdate,
    UserOut,
    UserUpdate,
)
from app.services.bankroll import (
    SOURCE_GROUP,
    SOURCE_MANUAL,
    BankrollResult,
    aggregate,
)

router = APIRouter(prefix="/me", tags=["bankroll"])

Range = Literal["all", "year", "month"]


def _range_start(range: str) -> date | None:
    """Calendar window: 'year' = since Jan 1, 'month' = since the 1st."""
    today = date.today()
    if range == "year":
        return date(today.year, 1, 1)
    if range == "month":
        return date(today.year, today.month, 1)
    return None  # "all"


def _own_entry(db: Session, entry_id: uuid.UUID, user_id: uuid.UUID) -> PersonalEntry:
    entry = db.get(PersonalEntry, entry_id)
    if entry is None or entry.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entry not found")
    return entry


@router.post(
    "/entries", response_model=PersonalEntryOut, status_code=status.HTTP_201_CREATED
)
def create_entry(
    body: PersonalEntryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PersonalEntryOut:
    entry = PersonalEntry(
        user_id=user.id,
        played_on=body.played_on,
        location=body.location,
        game_type=body.game_type,
        stakes=body.stakes,
        buy_in=body.buy_in,
        cash_out=body.cash_out,
        net=body.net,  # already resolved/validated by the schema
        duration_min=body.duration_min,
        notes=body.notes,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return PersonalEntryOut.model_validate(entry)


@router.get("/entries", response_model=list[PersonalEntryOut])
def list_entries(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[PersonalEntryOut]:
    rows = db.scalars(
        select(PersonalEntry)
        .where(PersonalEntry.user_id == user.id)
        .order_by(PersonalEntry.played_on.desc(), PersonalEntry.created_at.desc())
    ).all()
    return [PersonalEntryOut.model_validate(r) for r in rows]


@router.patch("/entries/{entry_id}", response_model=PersonalEntryOut)
def update_entry(
    entry_id: uuid.UUID,
    body: PersonalEntryUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PersonalEntryOut:
    entry = _own_entry(db, entry_id, user.id)
    entry.played_on = body.played_on
    entry.location = body.location
    entry.net = body.net  # already resolved/validated by the schema
    entry.buy_in = body.buy_in
    entry.cash_out = body.cash_out
    entry.game_type = body.game_type
    entry.stakes = body.stakes
    entry.duration_min = body.duration_min
    entry.notes = body.notes
    db.commit()
    db.refresh(entry)
    return PersonalEntryOut.model_validate(entry)


@router.delete("/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    entry = _own_entry(db, entry_id, user.id)
    db.delete(entry)
    db.commit()


def _manual_results(db: Session, user: User) -> list[BankrollResult]:
    q = select(PersonalEntry).where(PersonalEntry.user_id == user.id)
    return [
        BankrollResult(
            played_on=e.played_on,
            location=e.location,
            net=e.net,
            source=SOURCE_MANUAL,
            ref_id=e.id,
            duration_min=e.duration_min,
            currency=user.currency,
        )
        for e in db.scalars(q).all()
    ]


def _group_results(db: Session, user_id: uuid.UUID) -> list[BankrollResult]:
    """The user's net from each CLOSED group session they played (a reported
    cash-out). Pulled live — never copied into personal_entries."""
    players = db.scalars(
        select(SessionPlayer).where(
            SessionPlayer.user_id == user_id, SessionPlayer.cash_out.is_not(None)
        )
    ).all()
    if not players:
        return []
    session_ids = [sp.session_id for sp in players]
    sessions = {
        s.id: s
        for s in db.scalars(
            select(GameSession).where(
                GameSession.id.in_(session_ids), GameSession.status == STATUS_CLOSED
            )
        ).all()
    }
    buy_total: dict[uuid.UUID, int] = defaultdict(int)
    for b in db.scalars(
        select(BuyIn).where(BuyIn.session_id.in_(session_ids), BuyIn.user_id == user_id)
    ).all():
        buy_total[b.session_id] += b.amount

    # A night counts at its table, unless somebody wrote down where it was. Its title
    # is no place: "Hanukkah special" would show up as one with a single game.
    group_ids = {s.group_id for s in sessions.values()}
    groups = {g.id: g for g in db.scalars(select(Group).where(Group.id.in_(group_ids)))}

    results: list[BankrollResult] = []
    for sp in players:
        session = sessions.get(sp.session_id)
        if session is None:  # not closed
            continue
        group = groups[session.group_id]
        results.append(
            BankrollResult(
                played_on=session.played_on,
                location=session.location or group.name,
                net=sp.cash_out - buy_total.get(sp.session_id, 0),
                source=SOURCE_GROUP,
                ref_id=session.id,
                duration_min=None,
                currency=group.currency,
                title=session.title,
                group_id=group.id,
            )
        )
    return results


def _results(
    db: Session, user: User, range: Range, currency: str | None
) -> tuple[str, list[str], list[BankrollResult]]:
    """The results in one currency, because shekels and dollars don't add up. Without
    a choice it is the user's own, or the one they actually played in."""
    # Two disjoint sources; manual entries and group sessions never overlap.
    everything = _manual_results(db, user) + _group_results(db, user.id)
    currencies = sorted(
        {r.currency for r in everything} or {user.currency},
        key=lambda c: (c != user.currency, c),
    )
    shown = currency.upper() if currency else currencies[0]
    start = _range_start(range) or date.min
    results = [r for r in everything if r.currency == shown and r.played_on >= start]
    return shown, currencies, results


@router.get("/bankroll", response_model=BankrollOut)
def bankroll(
    range: Range = "all",
    currency: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BankrollOut:
    shown, currencies, results = _results(db, user, range, currency)
    stats = aggregate(results)
    return BankrollOut(
        range=range,
        currency=shown,
        currencies=currencies,
        total_net=stats.total_net,
        sessions_count=stats.sessions_count,
        win_rate=stats.win_rate,
        avg_session=stats.avg_session,
        biggest_win=stats.biggest_win,
        biggest_loss=stats.biggest_loss,
        hours=stats.hours,
        hourly_rate=stats.hourly_rate,
        by_location=[
            BankrollLocation(location=s.location, net=s.net, count=s.count)
            for s in stats.by_location
        ],
        series=[
            BankrollPoint(date=p.played_on, cumulative_net=p.cumulative_net)
            for p in stats.series
        ],
        timeline=[
            BankrollTimelineItem(
                date=r.played_on,
                title=r.title,
                location=r.location,
                group_id=r.group_id,
                net=r.net,
                source=r.source,
                ref_id=r.ref_id,
            )
            for r in stats.timeline
        ],
    )


def _csv_safe(value: str) -> str:
    """Guard against CSV/formula injection: a cell a spreadsheet would evaluate
    (leading =, +, -, @, tab, CR) is prefixed with a quote so it stays text."""
    if value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


@router.get("/bankroll/export.csv")
def export_bankroll_csv(
    range: Range = "all",
    currency: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Download the bankroll as a CSV ledger (oldest first, with a running total)."""
    shown, _, results = _results(db, user, range, currency)
    stats = aggregate(results)

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Date", "Night", "Location", "Source", "Net", "Running total", "Currency"])
    running = 0
    for r in sorted(stats.timeline, key=lambda x: x.played_on):
        running += r.net
        writer.writerow(
            [
                r.played_on.isoformat(),
                _csv_safe(r.title or ""),
                _csv_safe(r.location),
                r.source,
                f"{r.net / 100:.2f}",
                f"{running / 100:.2f}",
                _csv_safe(shown),
            ]
        )

    filename = f"pokernight-bankroll-{range}.csv"
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.patch("", response_model=UserOut)
def update_profile(
    body: UserUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Update the signed-in user's profile (display name and/or currency)."""
    if body.display_name is not None:
        user.display_name = body.display_name
    if body.currency is not None:
        user.currency = body.currency.upper()
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)
