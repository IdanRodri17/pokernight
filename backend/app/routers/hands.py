"""Hand logger (Phase 3).

Step 11: POST /hands/detect runs an authenticated photo upload through the shared
detection path (app.services.detection) and returns the structured board +
per-player hole cards plus a photo-quality verdict for the client retake gate.

Step 12: persist a confirmed hand and read it back —
  POST /groups/{id}/hands  save a hand (board, players, tags, optional pot/notes)
  GET  /groups/{id}/hands  hand history
  GET  /hands/{id}         a single hand + its players
All reads/writes require group membership (404, never 403, for non-members).
"""
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.group import STATUS_ACTIVE, Group, GroupMember
from app.models.hand import Hand, HandPlayer
from app.models.session import GameSession
from app.models.user import User
from app.schemas import (
    HandCreate,
    HandDetectPlayer,
    HandDetectResult,
    HandOut,
    HandPhotoQuality,
    HandPlayerOut,
    HandSummary,
)
from app.services import detection

router = APIRouter(tags=["hands"])


def _member(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


# --- detection (Step 11) ---


def _to_detect_result(data: dict) -> HandDetectResult:
    """Map a raw PokerVision response into the detect result shape."""
    analysis = data.get("game_analysis") or {}
    players = [
        HandDetectPlayer(
            name=p.get("name"),
            hole_cards=p.get("hole_cards", []),
            hand_description=p.get("hand_description"),
        )
        for p in analysis.get("players", [])
    ]
    quality = data.get("photo_quality") or {}
    return HandDetectResult(
        board=analysis.get("community_cards", []),
        players=players,
        quality=HandPhotoQuality(
            ok=bool(quality.get("ok", True)),
            reasons=quality.get("reasons") or [],
            cards_detected=quality.get("cards_detected") or 0,
        ),
    )


@router.post("/hands/detect", response_model=HandDetectResult)
def detect_hand(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
) -> HandDetectResult:
    return _to_detect_result(detection.detect_upload(file))


# --- persistence (Step 12) ---


def _hand_out(db: Session, hand: Hand) -> HandOut:
    players = db.scalars(
        select(HandPlayer).where(HandPlayer.hand_id == hand.id).order_by(HandPlayer.position)
    ).all()
    currency = db.scalar(select(Group.currency).where(Group.id == hand.group_id)) or "ILS"
    return HandOut(
        id=hand.id,
        group_id=hand.group_id,
        currency=currency,
        session_id=hand.session_id,
        logged_by=hand.logged_by,
        board=hand.board,
        pot=hand.pot,
        tags=hand.tags,
        notes=hand.notes,
        photo_url=hand.photo_url,
        created_at=hand.created_at,
        players=[HandPlayerOut.model_validate(p) for p in players],
    )


@router.post(
    "/groups/{group_id}/hands", response_model=HandOut, status_code=status.HTTP_201_CREATED
)
def create_hand(
    group_id: uuid.UUID,
    body: HandCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HandOut:
    if _member(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    if body.session_id is not None:
        session = db.get(GameSession, body.session_id)
        if session is None or session.group_id != group_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Session not found in this group"
            )
    # A player mapped to a user must be a member of this group.
    for p in body.players:
        if p.user_id is not None and _member(db, group_id, p.user_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="That player isn't in this group"
            )
    hand = Hand(
        group_id=group_id,
        session_id=body.session_id,
        logged_by=user.id,
        board=body.board,
        pot=body.pot,
        tags=body.tags,
        notes=body.notes,
        photo_url=body.photo_url,
    )
    db.add(hand)
    db.flush()
    for i, p in enumerate(body.players):
        db.add(
            HandPlayer(
                hand_id=hand.id,
                user_id=p.user_id,
                name=p.name,
                hole_cards=p.hole_cards,
                won=p.won,
                position=i,
            )
        )
    db.commit()
    db.refresh(hand)
    return _hand_out(db, hand)


@router.get("/groups/{group_id}/hands", response_model=list[HandSummary])
def list_hands(
    group_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[HandSummary]:
    if _member(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    hands = db.scalars(
        select(Hand).where(Hand.group_id == group_id).order_by(Hand.created_at.desc())
    ).all()
    if not hands:
        return []
    counts = dict(
        db.execute(
            select(HandPlayer.hand_id, func.count())
            .where(HandPlayer.hand_id.in_([h.id for h in hands]))
            .group_by(HandPlayer.hand_id)
        ).all()
    )
    return [
        HandSummary(
            id=h.id,
            board=h.board,
            pot=h.pot,
            tags=h.tags,
            player_count=counts.get(h.id, 0),
            created_at=h.created_at,
        )
        for h in hands
    ]


@router.get("/hands/{hand_id}", response_model=HandOut)
def get_hand(
    hand_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HandOut:
    hand = db.get(Hand, hand_id)
    if hand is None or _member(db, hand.group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hand not found")
    return _hand_out(db, hand)
