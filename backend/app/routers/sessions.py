"""Cash session endpoints (Phase 1, Step 4).

A session is created within a group; each player self-reports their own buy-ins
(rebuys) and cash-out while the session is open. Money is integer minor units.
"""
import uuid
from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.group import STATUS_ACTIVE, Group, GroupMember
from app.models.session import (
    STATUS_OPEN,
    TYPE_CASH,
    BuyIn,
    GameSession,
    SessionPlayer,
)
from app.models.user import User
from app.schemas import (
    BuyInCreate,
    BuyInOut,
    CashOutSet,
    SessionCreate,
    SessionOut,
    SessionPlayerOut,
    SessionSummary,
)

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


def _session_out(db: Session, session: GameSession, caller_id: uuid.UUID) -> SessionOut:
    players = db.scalars(
        select(SessionPlayer).where(SessionPlayer.session_id == session.id)
    ).all()
    buyins = db.scalars(
        select(BuyIn).where(BuyIn.session_id == session.id).order_by(BuyIn.created_at)
    ).all()
    names = {
        m.user_id: m.display_name
        for m in db.scalars(
            select(GroupMember).where(GroupMember.group_id == session.group_id)
        ).all()
    }
    currency = (
        db.scalar(select(Group.currency).where(Group.id == session.group_id)) or "ILS"
    )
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
            )
        )
    out_players.sort(key=lambda p: p.display_name.lower())
    return SessionOut(
        id=session.id,
        group_id=session.group_id,
        currency=currency,
        title=session.title,
        location=session.location,
        played_on=session.played_on,
        status=session.status,
        players=out_players,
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
    out: list[SessionSummary] = []
    for s in sessions:
        player_count = (
            db.scalar(
                select(func.count())
                .select_from(SessionPlayer)
                .where(SessionPlayer.session_id == s.id)
            )
            or 0
        )
        total = (
            db.scalar(
                select(func.coalesce(func.sum(BuyIn.amount), 0)).where(
                    BuyIn.session_id == s.id
                )
            )
            or 0
        )
        out.append(
            SessionSummary(
                id=s.id,
                title=s.title,
                played_on=s.played_on,
                status=s.status,
                player_count=player_count,
                total_buy_ins=total,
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
    _ensure_player(db, session_id, user.id)
    db.add(BuyIn(session_id=session_id, user_id=user.id, amount=body.amount))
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
    if buyin.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only remove your own buy-ins",
        )
    session = _get_session(db, buyin.session_id)
    if session.status != STATUS_OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="This session is no longer open"
        )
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
    sp = _ensure_player(db, session_id, user.id)
    sp.cash_out = body.amount
    db.commit()
    return _session_out(db, session, user.id)
