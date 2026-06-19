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

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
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
    HandEvaluatePlayer,
    HandEvaluateRequest,
    HandEvaluateResult,
    HandOut,
    HandPhotoQuality,
    HandPlayerOut,
    HandSummary,
)
from app.services import card_image, detection, feed, pokervision
from app.services.storage import MediaStorage, get_media_storage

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


def _won_flags(analysis: dict):
    """Per-player 'won' from the detector's/evaluator's called winner."""
    winner = analysis.get("winner") or {}
    winner_name = winner.get("name")
    tie = bool(analysis.get("tie", False))
    winning_hand = winner.get("winning_hand")
    players = analysis.get("players") or []
    if tie and not winning_hand and players:
        # On a tie there may be no single winner; tied players share the rank.
        winning_hand = players[0].get("hand_description")

    def won(p: dict) -> bool:
        return tie or (winner_name is not None and p.get("name") == winner_name)

    return won, winning_hand, tie


def _to_detect_result(data: dict) -> HandDetectResult:
    """Map a raw PokerVision response into the detect result shape."""
    analysis = data.get("game_analysis") or {}
    won, winning_hand, tie = _won_flags(analysis)
    players = [
        HandDetectPlayer(
            name=p.get("name"),
            hole_cards=p.get("hole_cards", []),
            hand_description=p.get("hand_description"),
            won=won(p),
        )
        for p in analysis.get("players", [])
    ]
    quality = data.get("photo_quality") or {}
    return HandDetectResult(
        board=analysis.get("community_cards", []),
        players=players,
        winning_hand=winning_hand,
        tie=tie,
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


@router.post("/hands/evaluate", response_model=HandEvaluateResult)
def evaluate_hand(
    body: HandEvaluateRequest,
    user: User = Depends(get_current_user),
) -> HandEvaluateResult:
    """Re-evaluate the winner after the user corrects the cards (heads-up)."""
    try:
        data = pokervision.evaluate(
            body.player1_cards, body.community_cards, body.player2_cards
        )
    except pokervision.PokerVisionError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    analysis = data.get("game_analysis") or {}
    won, winning_hand, tie = _won_flags(analysis)
    return HandEvaluateResult(
        winning_hand=winning_hand,
        tie=tie,
        players=[
            HandEvaluatePlayer(
                name=p.get("name"),
                hand_description=p.get("hand_description"),
                won=won(p),
            )
            for p in analysis.get("players", [])
        ],
    )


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
        winning_hand=hand.winning_hand,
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
        winning_hand=body.winning_hand,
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
                hand_description=p.hand_description,
                position=i,
            )
        )
    winner = next((p for p in body.players if p.won), None)
    feed.emit(
        db,
        group_id,
        feed.TYPE_HAND_LOGGED,
        {
            "hand_id": str(hand.id),
            "winner_name": winner.name if winner else None,
            "winning_hand": body.winning_hand,
            "pot": body.pot,
        },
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
    ids = [h.id for h in hands]
    counts = dict(
        db.execute(
            select(HandPlayer.hand_id, func.count())
            .where(HandPlayer.hand_id.in_(ids))
            .group_by(HandPlayer.hand_id)
        ).all()
    )
    # Winner name(s) per hand (a split pot has several won=True players).
    winners_by_hand: dict[uuid.UUID, list[str]] = {}
    for hid, name in db.execute(
        select(HandPlayer.hand_id, HandPlayer.name).where(
            HandPlayer.hand_id.in_(ids), HandPlayer.won.is_(True)
        )
    ).all():
        winners_by_hand.setdefault(hid, []).append(name)

    def winner_label(hid: uuid.UUID) -> str | None:
        names = winners_by_hand.get(hid, [])
        return "Split pot" if len(names) > 1 else (names[0] if names else None)

    # Where the hand was played (from its session, when linked).
    session_ids = [h.session_id for h in hands if h.session_id]
    locations: dict[uuid.UUID, str | None] = {}
    if session_ids:
        locations = dict(
            db.execute(
                select(GameSession.id, GameSession.location).where(
                    GameSession.id.in_(session_ids)
                )
            ).all()
        )

    return [
        HandSummary(
            id=h.id,
            board=h.board,
            pot=h.pot,
            tags=h.tags,
            winning_hand=h.winning_hand,
            winner_name=winner_label(h.id),
            location=locations.get(h.session_id) if h.session_id else None,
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


@router.get("/hands/{hand_id}/card-image")
def hand_card_image(
    hand_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: MediaStorage = Depends(get_media_storage),
) -> Response:
    """A shareable PNG of the hand (board + players + winner + pot).

    Rendered once and cached in MediaStorage; subsequent requests serve the blob.
    Hands are immutable after logging, but the pot's currency symbol comes from
    the (mutable) group currency, so the cache key includes it — changing the
    group currency simply renders a fresh image under a new key.
    """
    hand = db.get(Hand, hand_id)
    if hand is None or _member(db, hand.group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hand not found")

    currency = db.scalar(select(Group.currency).where(Group.id == hand.group_id)) or "ILS"
    key = f"hands/{hand_id}-{currency}.png"
    png = storage.load(key)
    if png is None:
        players = db.scalars(
            select(HandPlayer).where(HandPlayer.hand_id == hand.id).order_by(HandPlayer.position)
        ).all()
        png = card_image.render_hand(
            hand.board,
            [
                {
                    "name": p.name,
                    "hole_cards": p.hole_cards,
                    "won": p.won,
                    "hand_description": p.hand_description,
                }
                for p in players
            ],
            hand.winning_hand,
            hand.pot,
            currency,
        )
        storage.save(key, png, "image/png")
    return Response(content=png, media_type="image/png")
