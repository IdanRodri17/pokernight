"""Cash session endpoints (Phase 1, Steps 4-5).

A session is created within a group; each player self-reports their own buy-ins
(rebuys) and cash-out while it's open, confirms their numbers, and the host
closes the night (blocked if the money doesn't balance). Money is integer
minor units.
"""
import uuid
from collections import defaultdict
from datetime import UTC, date, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

import app.services.feed as feed
from app.database import get_db
from app.deps import get_current_user
from app.models.group import ROLE_HOST, STATUS_ACTIVE, Group, GroupMember
from app.models.session import (
    STATUS_CLOSED,
    STATUS_OPEN,
    TYPE_CASH,
    TYPE_TOURNAMENT,
    BuyIn,
    GameSession,
    SessionPlayer,
)
from app.models.settlement import STATUS_PAID, Settlement
from app.models.user import User
from app.schemas import (
    BuyInCreate,
    BuyInOut,
    CashOutSet,
    GroupMemberOut,
    PrizesSet,
    SessionCreate,
    SessionOut,
    SessionPlayerOut,
    SessionSummary,
    SessionUpdate,
    SettlementOut,
    SettlementUpdate,
)
from app.services import nights
from app.services.settle_up import settle

router = APIRouter(tags=["sessions"])


def _group_member(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


def _get_session(db: Session, session_id: uuid.UUID) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return session


def _require_open_member(db: Session, session: GameSession, user_id: uuid.UUID) -> None:
    if _group_member(db, session.group_id, user_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    if session.status != STATUS_OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="This session is no longer open"
        )


def _ensure_player(db: Session, session_id: uuid.UUID, user_id: uuid.UUID) -> SessionPlayer:
    sp = db.scalar(
        select(SessionPlayer).where(
            SessionPlayer.session_id == session_id, SessionPlayer.user_id == user_id
        )
    )
    if sp is None:
        sp = SessionPlayer(session_id=session_id, user_id=user_id)
        db.add(sp)
        db.flush()
    return sp


def _resolve_target(
    db: Session, session: GameSession, caller: User, target_user_id: uuid.UUID | None
) -> uuid.UUID:
    """Self by default; the host may report for another member (e.g. a guest)."""
    if target_user_id is None or target_user_id == caller.id:
        return caller.id
    caller_member = _group_member(db, session.group_id, caller.id)
    if caller_member is None or caller_member.role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the host can report for another player",
        )
    if _group_member(db, session.group_id, target_user_id) is None and not db.scalar(
        # Somebody who left the table in the middle of a night still has chips there.
        select(SessionPlayer.id).where(
            SessionPlayer.session_id == session.id, SessionPlayer.user_id == target_user_id
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="That player isn't in this group",
        )
    return target_user_id


def _session_out(db: Session, session: GameSession, caller_id: uuid.UUID) -> SessionOut:
    players = db.scalars(
        select(SessionPlayer).where(SessionPlayer.session_id == session.id)
    ).all()
    buyins = db.scalars(
        select(BuyIn).where(BuyIn.session_id == session.id).order_by(BuyIn.created_at)
    ).all()
    members = db.scalars(
        select(GroupMember)
        .where(GroupMember.group_id == session.group_id)
        .order_by(GroupMember.created_at, GroupMember.id)
    ).all()
    names = {m.user_id: m.display_name for m in members}
    guest_ids = set(
        db.scalars(
            select(User.id).where(
                User.id.in_([m.user_id for m in members]), User.is_guest.is_(True)
            )
        ).all()
    )
    caller_role = next((m.role for m in members if m.user_id == caller_id), None)
    is_host = caller_role == ROLE_HOST
    can_rename = is_host or session.created_by == caller_id
    group = db.get(Group, session.group_id)
    by_user: dict[uuid.UUID, list[BuyIn]] = defaultdict(list)
    for b in buyins:
        by_user[b.user_id].append(b)

    out_players: list[SessionPlayerOut] = []
    total_buy = 0
    total_cash = 0
    for sp in players:
        bs = by_user.get(sp.user_id, [])
        bt = sum(b.amount for b in bs)
        total_buy += bt
        net = sp.cash_out - bt if sp.cash_out is not None else None
        if sp.cash_out is not None:
            total_cash += sp.cash_out
        out_players.append(
            SessionPlayerOut(
                user_id=sp.user_id,
                display_name=names.get(sp.user_id, "Unknown"),
                buy_ins=[BuyInOut(id=b.id, amount=b.amount) for b in bs],
                buy_in_total=bt,
                cash_out=sp.cash_out,
                net=net,
                confirmed=sp.confirmed,
                is_me=sp.user_id == caller_id,
                is_guest=sp.user_id in guest_ids,
            )
        )
    out_players.sort(key=lambda p: p.display_name.lower())
    return SessionOut(
        id=session.id,
        group_id=session.group_id,
        group_name=group.name,
        currency=group.currency,
        title=session.title,
        location=session.location,
        played_on=session.played_on,
        started_at=session.created_at,
        status=session.status,
        type=session.type,
        is_host=is_host,
        can_rename=can_rename,
        players=out_players,
        members=[
            GroupMemberOut(
                user_id=m.user_id,
                display_name=m.display_name,
                role=m.role,
                status=m.status,
                is_guest=m.user_id in guest_ids,
            )
            for m in members
            if m.status == STATUS_ACTIVE
        ],
        total_buy_ins=total_buy,
        total_cash_outs=total_cash,
        balance=total_cash - total_buy,
    )


@router.post(
    "/groups/{group_id}/sessions",
    response_model=SessionOut,
    status_code=status.HTTP_201_CREATED,
)
def create_session(
    group_id: uuid.UUID,
    body: SessionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    if _group_member(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    session = GameSession(
        group_id=group_id,
        type=TYPE_CASH,
        title=body.title,
        location=body.location,
        played_on=body.played_on or date.today(),
        status=STATUS_OPEN,
        created_by=user.id,
        notes=body.notes,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return _session_out(db, session, user.id)


@router.get("/groups/{group_id}/sessions", response_model=list[SessionSummary])
def list_sessions(
    group_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SessionSummary]:
    if _group_member(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    sessions = db.scalars(
        select(GameSession)
        .where(GameSession.group_id == group_id)
        .order_by(GameSession.played_on.desc(), GameSession.created_at.desc())
    ).all()
    ids = [s.id for s in sessions]
    totals = nights.bought_in(db, ids)
    counts = nights.player_counts(db, ids)
    results = nights.nets(db, [s.id for s in sessions if s.status == STATUS_CLOSED])
    names = dict(
        db.execute(
            select(GroupMember.user_id, GroupMember.display_name).where(
                GroupMember.group_id == group_id
            )
        )
        .tuples()
        .all()
    )

    out: list[SessionSummary] = []
    for s in sessions:
        nets = results.get(s.id, {})
        winner = max(nets, key=nets.get, default=None)
        if winner and nets[winner] <= 0:  # everyone broke even
            winner = None
        out.append(
            SessionSummary(
                id=s.id,
                title=s.title,
                played_on=s.played_on,
                status=s.status,
                type=s.type,
                player_count=counts.get(s.id, 0),
                total_buy_ins=totals.get(s.id, 0),
                winner_name=names.get(winner),
                winner_net=nets.get(winner),
                my_net=nets.get(user.id),
            )
        )
    return out


@router.get("/sessions/{session_id}", response_model=SessionOut)
def get_session(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    session = _get_session(db, session_id)
    if _group_member(db, session.group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return _session_out(db, session, user.id)


@router.patch("/sessions/{session_id}", response_model=SessionOut)
def update_session(
    session_id: uuid.UUID,
    body: SessionUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    session = _get_session(db, session_id)
    membership = _group_member(db, session.group_id, user.id)
    if membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    if session.created_by != user.id and membership.role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the session creator or group host can edit this session",
        )
    if body.title is not None:
        session.title = body.title
    if body.location is not None:
        session.location = body.location
    if body.notes is not None:
        session.notes = body.notes
    db.commit()
    return _session_out(db, session, user.id)


@router.post(
    "/sessions/{session_id}/buyins",
    response_model=SessionOut,
    status_code=status.HTTP_201_CREATED,
)
def add_buyin(
    session_id: uuid.UUID,
    body: BuyInCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    session = _get_session(db, session_id)
    _require_open_member(db, session, user.id)
    target = _resolve_target(db, session, user, body.user_id)
    player = _ensure_player(db, session_id, target)
    if target != user.id:
        player.confirmed = False  # someone else changed their numbers
    db.add(BuyIn(session_id=session_id, user_id=target, amount=body.amount))
    db.commit()
    return _session_out(db, session, user.id)


@router.delete("/buyins/{buy_in_id}", response_model=SessionOut)
def delete_buyin(
    buy_in_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    buyin = db.get(BuyIn, buy_in_id)
    if buyin is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buy-in not found")
    session = _get_session(db, buyin.session_id)
    if buyin.user_id != user.id:
        member = _group_member(db, session.group_id, user.id)
        if member is None or member.role != ROLE_HOST:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only remove your own buy-ins",
            )
    if session.status != STATUS_OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="This session is no longer open"
        )
    if buyin.user_id != user.id:
        _ensure_player(db, session.id, buyin.user_id).confirmed = False
    db.delete(buyin)
    db.commit()
    return _session_out(db, session, user.id)


@router.put("/sessions/{session_id}/cashout", response_model=SessionOut)
def set_cashout(
    session_id: uuid.UUID,
    body: CashOutSet,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    session = _get_session(db, session_id)
    _require_open_member(db, session, user.id)
    target = _resolve_target(db, session, user, body.user_id)
    sp = _ensure_player(db, session_id, target)
    sp.cash_out = body.amount
    # Your own word is enough. What the host reports for you is yours to confirm.
    sp.confirmed = target == user.id
    db.commit()
    return _session_out(db, session, user.id)


@router.put("/sessions/{session_id}/prizes", response_model=SessionOut)
def set_prizes(
    session_id: uuid.UUID,
    body: PrizesSet,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    """The end of a tournament: the winners cash out with their prize and everybody else
    with nothing, so that it counts in the standings like any other night."""
    session = _get_session(db, session_id)
    _require_open_member(db, session, user.id)
    if _group_member(db, session.group_id, user.id).role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can give out the prizes"
        )
    players = db.scalars(
        select(SessionPlayer).where(SessionPlayer.session_id == session_id)
    ).all()
    prizes = {prize.user_id: prize.amount for prize in body.prizes}
    if len(prizes) < len(body.prizes) or prizes.keys() - {p.user_id for p in players}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Every prize goes to a different player of this night",
        )
    if sum(prizes.values()) != nights.bought_in(db, [session_id]).get(session_id, 0):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The pot has changed. Check the prizes again.",
        )
    for player in players:
        player.cash_out = prizes.get(player.user_id, 0)
        player.confirmed = player.user_id == user.id
    session.type = TYPE_TOURNAMENT
    db.commit()
    return _session_out(db, session, user.id)


@router.post("/sessions/{session_id}/confirm", response_model=SessionOut)
def confirm_session(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    session = _get_session(db, session_id)
    _require_open_member(db, session, user.id)
    sp = db.scalar(
        select(SessionPlayer).where(
            SessionPlayer.session_id == session_id, SessionPlayer.user_id == user.id
        )
    )
    if sp is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Add your buy-in and cash-out before confirming",
        )
    sp.confirmed = True
    db.commit()
    return _session_out(db, session, user.id)


@router.post("/sessions/{session_id}/close", response_model=SessionOut)
def close_session(
    session_id: uuid.UUID,
    override: bool = False,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionOut:
    session = _get_session(db, session_id)
    membership = _group_member(db, session.group_id, user.id)
    if membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    if membership.role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can close the night"
        )
    if session.status != STATUS_OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="This session is already closed"
        )

    players = db.scalars(
        select(SessionPlayer).where(SessionPlayer.session_id == session_id)
    ).all()
    names = {
        m.user_id: m.display_name
        for m in db.scalars(
            select(GroupMember).where(GroupMember.group_id == session.group_id)
        ).all()
    }
    buy_by_user: dict[uuid.UUID, int] = defaultdict(int)
    for b in db.scalars(select(BuyIn).where(BuyIn.session_id == session_id)).all():
        buy_by_user[b.user_id] += b.amount
    total_buy = sum(buy_by_user.values())
    total_cash = sum(sp.cash_out for sp in players if sp.cash_out is not None)
    unreported = [names.get(sp.user_id, "Unknown") for sp in players if sp.cash_out is None]
    difference = total_cash - total_buy  # + = over, - = short

    if not override and (unreported or difference != 0):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "reason": "unreported" if unreported else "imbalance",
                "total_buy_ins": total_buy,
                "total_cash_outs": total_cash,
                "difference": difference,
                "unreported": unreported,
                "breakdown": [
                    {
                        "display_name": names.get(sp.user_id, "Unknown"),
                        "buy_in_total": buy_by_user.get(sp.user_id, 0),
                        "cash_out": sp.cash_out,
                        "net": (sp.cash_out - buy_by_user.get(sp.user_id, 0))
                        if sp.cash_out is not None
                        else None,
                    }
                    for sp in players
                ],
            },
        )

    session.status = STATUS_CLOSED
    session.closed_at = datetime.now(UTC)
    results = [
        (sp.user_id, names.get(sp.user_id, "Unknown"), sp.cash_out - buy_by_user[sp.user_id])
        for sp in players
        if sp.cash_out is not None
    ]
    feed.emit_session_result(db, session, results, total_buy)
    if override and (unreported or difference != 0):
        note = f"[Closed with override by {user.display_name} (off by {difference})]"
        session.notes = f"{session.notes}\n{note}" if session.notes else note

    settle(db, session)
    db.commit()
    return _session_out(db, session, user.id)


def _settlement_out(s: Settlement, names: dict[uuid.UUID, str]) -> SettlementOut:
    return SettlementOut(
        id=s.id,
        from_user_id=s.from_user,
        from_name=names.get(s.from_user, "Unknown"),
        to_user_id=s.to_user,
        to_name=names.get(s.to_user, "Unknown"),
        amount=s.amount,
        status=s.status,
        paid_at=s.paid_at,
    )


@router.get("/sessions/{session_id}/settlements", response_model=list[SettlementOut])
def list_settlements(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SettlementOut]:
    session = _get_session(db, session_id)
    if _group_member(db, session.group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    names = {
        m.user_id: m.display_name
        for m in db.scalars(
            select(GroupMember).where(GroupMember.group_id == session.group_id)
        ).all()
    }
    settlements = db.scalars(
        select(Settlement)
        .where(Settlement.session_id == session_id)
        .order_by(Settlement.amount.desc())
    ).all()
    return [_settlement_out(s, names) for s in settlements]


@router.patch("/settlements/{settlement_id}", response_model=SettlementOut)
def update_settlement(
    settlement_id: uuid.UUID,
    body: SettlementUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SettlementOut:
    s = db.get(Settlement, settlement_id)
    if s is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Settlement not found")
    session = _get_session(db, s.session_id)
    membership = _group_member(db, session.group_id, user.id)
    if membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Settlement not found")
    if user.id not in (s.from_user, s.to_user) and membership.role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the payer, payee, or host can update this payment",
        )
    s.status = body.status
    s.paid_at = datetime.now(UTC) if body.status == STATUS_PAID else None
    db.commit()
    names = {
        m.user_id: m.display_name
        for m in db.scalars(
            select(GroupMember).where(GroupMember.group_id == session.group_id)
        ).all()
    }
    return _settlement_out(s, names)
