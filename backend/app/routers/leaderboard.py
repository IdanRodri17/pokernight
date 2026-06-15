"""Leaderboard + head-to-head (Phase 1, Step 7).

Group-scoped aggregation over *closed* sessions: per-member net profit, biggest
night, win rate, sessions played, total buy-in volume, most rebuys, and current
streak; plus the money flowed between any two players. Reads require membership
(404 — never 403 — when the caller isn't a member, to avoid leaking existence).
Money is integer minor units throughout; division happens only at the display
edge on the frontend.
"""
import uuid
from collections import defaultdict
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.group import STATUS_ACTIVE, Group, GroupMember
from app.models.session import STATUS_CLOSED, BuyIn, GameSession, SessionPlayer
from app.models.settlement import Settlement
from app.models.user import User
from app.schemas import (
    HeadToHeadOut,
    HeadToHeadPlayer,
    LeaderboardEntryOut,
    LeaderboardOut,
)
from app.services.streak import current_streak

router = APIRouter(prefix="/groups", tags=["leaderboard"])

Range = Literal["all", "year", "month"]


def _membership(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


def _range_start(range: str) -> date | None:
    """Calendar-based window: 'year' = since Jan 1, 'month' = since the 1st."""
    today = date.today()
    if range == "year":
        return date(today.year, 1, 1)
    if range == "month":
        return date(today.year, today.month, 1)
    return None  # "all"


def _closed_sessions(
    db: Session, group_id: uuid.UUID, range: str
) -> list[GameSession]:
    """Closed sessions in the group within the range, newest game first."""
    q = select(GameSession).where(
        GameSession.group_id == group_id, GameSession.status == STATUS_CLOSED
    )
    start = _range_start(range)
    if start is not None:
        q = q.where(GameSession.played_on >= start)
    return db.scalars(
        q.order_by(GameSession.played_on.desc(), GameSession.created_at.desc())
    ).all()


def _member_names(db: Session, group_id: uuid.UUID) -> dict[uuid.UUID, str]:
    """All members' display names (incl. removed members and guests), by user_id."""
    return {
        m.user_id: m.display_name
        for m in db.scalars(
            select(GroupMember).where(GroupMember.group_id == group_id)
        ).all()
    }


def _guest_ids(db: Session, user_ids: set[uuid.UUID]) -> set[uuid.UUID]:
    if not user_ids:
        return set()
    return set(
        db.scalars(
            select(User.id).where(User.id.in_(user_ids), User.is_guest.is_(True))
        ).all()
    )


@router.get("/{group_id}/leaderboard", response_model=LeaderboardOut)
def leaderboard(
    group_id: uuid.UUID,
    range: Range = "all",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LeaderboardOut:
    if _membership(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    group = db.get(Group, group_id)
    currency = group.currency if group else "ILS"

    sessions = _closed_sessions(db, group_id, range)
    if not sessions:
        return LeaderboardOut(
            group_id=group_id, currency=currency, range=range, entries=[]
        )
    session_ids = [s.id for s in sessions]
    # sessions are newest-first; index 0 is the most recent game (for streaks).
    order = {sid: i for i, sid in enumerate(session_ids)}
    names = _member_names(db, group_id)

    players = db.scalars(
        select(SessionPlayer).where(SessionPlayer.session_id.in_(session_ids))
    ).all()
    buyins = db.scalars(
        select(BuyIn).where(BuyIn.session_id.in_(session_ids))
    ).all()

    buy_total: dict[tuple[uuid.UUID, uuid.UUID], int] = defaultdict(int)
    buy_count: dict[tuple[uuid.UUID, uuid.UUID], int] = defaultdict(int)
    for b in buyins:
        buy_total[(b.session_id, b.user_id)] += b.amount
        buy_count[(b.session_id, b.user_id)] += 1

    agg: dict[uuid.UUID, dict] = {}
    for sp in players:
        # A "result" requires a reported cash-out. Override-closed sessions can
        # leave a player with cash_out = None; net is undefined there, so skip it
        # rather than silently counting buy-ins as a loss.
        if sp.cash_out is None:
            continue
        bt = buy_total[(sp.session_id, sp.user_id)]
        net = sp.cash_out - bt
        rebuys = max(0, buy_count[(sp.session_id, sp.user_id)] - 1)
        a = agg.setdefault(
            sp.user_id,
            {
                "net": 0,
                "biggest": None,
                "wins": 0,
                "sessions": 0,
                "volume": 0,
                "most_rebuys": 0,
                "results": [],  # (order_index, net) for the streak
            },
        )
        a["net"] += net
        a["biggest"] = net if a["biggest"] is None else max(a["biggest"], net)
        a["wins"] += 1 if net > 0 else 0
        a["sessions"] += 1
        a["volume"] += bt
        a["most_rebuys"] = max(a["most_rebuys"], rebuys)
        a["results"].append((order[sp.session_id], net))

    guest_ids = _guest_ids(db, set(agg.keys()))

    entries: list[LeaderboardEntryOut] = []
    for uid, a in agg.items():
        a["results"].sort(key=lambda t: t[0])  # newest game first
        nets_newest_first = [net for _, net in a["results"]]
        sessions_played = a["sessions"]
        entries.append(
            LeaderboardEntryOut(
                user_id=uid,
                display_name=names.get(uid, "Unknown"),
                is_guest=uid in guest_ids,
                is_me=uid == user.id,
                net_profit=a["net"],
                biggest_night=a["biggest"],
                sessions_played=sessions_played,
                wins=a["wins"],
                win_rate=round(a["wins"] / sessions_played, 4)
                if sessions_played
                else None,
                total_buy_in_volume=a["volume"],
                most_rebuys=a["most_rebuys"],
                current_streak=current_streak(nets_newest_first),
            )
        )
    entries.sort(key=lambda e: (-e.net_profit, e.display_name.lower()))
    return LeaderboardOut(
        group_id=group_id, currency=currency, range=range, entries=entries
    )


@router.get("/{group_id}/headtohead", response_model=HeadToHeadOut)
def head_to_head(
    group_id: uuid.UUID,
    a: uuid.UUID,
    b: uuid.UUID,
    range: Range = "all",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HeadToHeadOut:
    if _membership(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    if a == b:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Pick two different players",
        )
    # Both must belong to the group (active or removed — historical play counts).
    member_a = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id, GroupMember.user_id == a
        )
    )
    member_b = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id, GroupMember.user_id == b
        )
    )
    if member_a is None or member_b is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="That player isn't in this group",
        )
    group = db.get(Group, group_id)
    currency = group.currency if group else "ILS"

    sessions = _closed_sessions(db, group_id, range)
    session_ids = [s.id for s in sessions]
    a_paid_b = 0
    b_paid_a = 0
    count = 0
    if session_ids:
        setts = db.scalars(
            select(Settlement).where(
                Settlement.session_id.in_(session_ids),
                Settlement.from_user.in_([a, b]),
                Settlement.to_user.in_([a, b]),
            )
        ).all()
        for s in setts:
            if s.from_user == a and s.to_user == b:
                a_paid_b += s.amount
                count += 1
            elif s.from_user == b and s.to_user == a:
                b_paid_a += s.amount
                count += 1

    guest_ids = _guest_ids(db, {a, b})
    return HeadToHeadOut(
        group_id=group_id,
        currency=currency,
        range=range,
        player_a=HeadToHeadPlayer(
            user_id=a, display_name=member_a.display_name, is_guest=a in guest_ids
        ),
        player_b=HeadToHeadPlayer(
            user_id=b, display_name=member_b.display_name, is_guest=b in guest_ids
        ),
        a_paid_b=a_paid_b,
        b_paid_a=b_paid_a,
        net=b_paid_a - a_paid_b,
        settlement_count=count,
    )
