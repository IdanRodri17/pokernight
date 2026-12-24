"""Every game a player has a result for: closed nights at their tables, and games they
logged by hand. The bankroll and the year in review both start from this list.
"""
import uuid
from collections import Counter, defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.group import Group
from app.models.personal_entry import PersonalEntry
from app.models.session import STATUS_CLOSED, BuyIn, GameSession, SessionPlayer
from app.models.user import User
from app.services.bankroll import SOURCE_GROUP, SOURCE_MANUAL, BankrollResult


def played_results(db: Session, user: User) -> list[BankrollResult]:
    """The two sources never overlap."""
    return _manual_results(db, user) + _group_results(db, user.id)


def in_one_currency(
    results: list[BankrollResult], own: str, wanted: str | None
) -> tuple[str, list[str], list[BankrollResult]]:
    """Shekels and dollars don't add up, so every total is in one currency. Without a
    choice it is the user's own, or the one they actually played in. Returns it, the
    ones there are to choose from, and the results in it."""
    currencies = sorted({r.currency for r in results} or {own}, key=lambda c: (c != own, c))
    shown = wanted.upper() if wanted else currencies[0]
    return shown, currencies, [r for r in results if r.currency == shown]


def most_nights_with(
    db: Session, user_id: uuid.UUID, results: list[BankrollResult]
) -> tuple[User, int] | None:
    """Who else was there on most of these nights, and on how many."""
    nights = [r.ref_id for r in results if r.source == SOURCE_GROUP]
    others = Counter(
        db.scalars(
            select(SessionPlayer.user_id).where(
                SessionPlayer.session_id.in_(nights), SessionPlayer.user_id != user_id
            )
        )
    )
    if not others:
        return None
    friend, count = others.most_common(1)[0]
    return db.get(User, friend), count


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
            table=e.location,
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
                table=group.name,
            )
        )
    return results
