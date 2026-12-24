"""Hand logger (Phase 3).

Step 11: POST /hands/detect runs an authenticated photo upload through the shared
detection path (app.services.detection) and returns the structured board +
per-player hole cards plus a photo-quality verdict for the client retake gate.

Step 12: persist a confirmed hand and read it back —
  POST /groups/{id}/hands  save a hand (board, players, tags, optional pot/notes)
  GET  /groups/{id}/hands  hand history
  GET  /hands/{id}         a single hand + its players
All reads/writes require group membership (404, never 403, for non-members).
POST /hands/evaluate only compares cards, so it is open to everybody.
"""
import logging
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from sqlalchemy import delete, func, or_, select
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
    HandUpdate,
    PersonalHandCreate,
)
from app.services import card_image, detection, evaluator, feed, palette
from app.services.storage import MediaStorage, get_media_storage
from app.services.street_equity import bad_beat, street_equities

log = logging.getLogger(__name__)

router = APIRouter(tags=["hands"])


def _member(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


def _can_view_hand(db: Session, hand: Hand, user_id: uuid.UUID) -> bool:
    """A personal hand is the logger's own; a group hand is visible to members.
    The logger also keeps access to a group hand they saved to their personal
    folder, even if they later leave the group (it lives in their folder)."""
    if hand.group_id is None:
        return hand.logged_by == user_id
    if hand.logged_by == user_id and hand.saved_to_personal:
        return True
    return _member(db, hand.group_id, user_id) is not None


def _who_sits_there(db: Session, group_id: uuid.UUID) -> list[uuid.UUID]:
    """In the order they joined, which decides the colors of their chips."""
    return list(
        db.scalars(
            select(GroupMember.user_id)
            .where(GroupMember.group_id == group_id, GroupMember.status == STATUS_ACTIVE)
            .order_by(GroupMember.created_at, GroupMember.id)
        )
    )


def _currency_for(db: Session, hand: Hand) -> str:
    if hand.group_id is None:
        # personal hand → the logger's preferred currency
        return db.scalar(select(User.currency).where(User.id == hand.logged_by)) or "ILS"
    return db.scalar(select(Group.currency).where(Group.id == hand.group_id)) or "ILS"


def _can_edit_hand(hand: Hand, user_id: uuid.UUID) -> bool:
    """Only the person who logged the hand may edit it."""
    return hand.logged_by == user_id


def _invalidate_card_image(storage: MediaStorage, hand_id: uuid.UUID) -> None:
    storage.delete_prefix(f"hands/{hand_id}-")


# --- detection (Step 11) ---


def _won_flags(analysis: dict):
    """Per-player 'won' from the detector's called winner."""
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
def evaluate_hand(body: HandEvaluateRequest) -> HandEvaluateResult:
    """Who wins with these cards? The page for visitors without an account asks too."""
    try:
        seats = evaluator.showdown(body.hands, body.board, body.game_type)
    except ValueError as exc:  # a card that doesn't exist, or one dealt twice
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    winners = [s for s in seats if s.won]
    return HandEvaluateResult(
        winning_hand=winners[0].description,
        tie=len(winners) > 1,
        players=[HandEvaluatePlayer(hand_description=s.description, won=s.won) for s in seats],
    )


# --- persistence (Step 12) ---


def _hand_out(db: Session, hand: Hand) -> HandOut:
    players = db.scalars(
        select(HandPlayer).where(HandPlayer.hand_id == hand.id).order_by(HandPlayer.position)
    ).all()
    return HandOut(
        id=hand.id,
        group_id=hand.group_id,
        currency=_currency_for(db, hand),
        session_id=hand.session_id,
        logged_by=hand.logged_by,
        game_type=hand.game_type,
        board=hand.board,
        pot=hand.pot,
        tags=hand.tags,
        notes=hand.notes,
        winning_hand=hand.winning_hand,
        location=hand.location,
        saved_to_personal=hand.saved_to_personal,
        photo_url=hand.photo_url,
        created_at=hand.created_at,
        players=[HandPlayerOut.model_validate(p) for p in players],
        bad_beat=bad_beat(players),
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
        game_type=body.game_type,
        board=body.board,
        pot=body.pot,
        tags=body.tags,
        notes=body.notes,
        winning_hand=body.winning_hand,
        photo_url=body.photo_url,
        saved_to_personal=body.save_to_personal,
    )
    db.add(hand)
    db.flush()
    equities = street_equities(body.board, [p.hole_cards for p in body.players])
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
                equity_by_street=equities[i],
            )
        )
    feed.emit(
        db,
        group_id,
        feed.TYPE_HAND_LOGGED,
        {
            "hand_id": str(hand.id),
            "winners": [feed.winner(p.user_id, p.name) for p in body.players if p.won],
            "winning_hand": body.winning_hand,
            "pot": body.pot,
        },
    )
    db.commit()
    db.refresh(hand)
    return _hand_out(db, hand)


def _summaries(db: Session, hands: list[Hand]) -> list[HandSummary]:
    """Build HandSummary rows for a set of hands: player counts, winner label
    (split-pot aware), and location (the hand's own, else its session's)."""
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

    session_ids = [h.session_id for h in hands if h.session_id]
    session_locations: dict[uuid.UUID, str | None] = {}
    if session_ids:
        session_locations = dict(
            db.execute(
                select(GameSession.id, GameSession.location).where(
                    GameSession.id.in_(session_ids)
                )
            ).all()
        )

    # Per-hand currency: a personal folder mixes a user's own hands (their
    # preferred currency) with group hands that may use another currency.
    group_ids = {h.group_id for h in hands if h.group_id is not None}
    group_currencies: dict[uuid.UUID, str] = {}
    if group_ids:
        group_currencies = dict(
            db.execute(
                select(Group.id, Group.currency).where(Group.id.in_(group_ids))
            ).all()
        )
    personal_user_ids = {h.logged_by for h in hands if h.group_id is None}
    user_currencies: dict[uuid.UUID, str] = {}
    if personal_user_ids:
        user_currencies = dict(
            db.execute(
                select(User.id, User.currency).where(User.id.in_(personal_user_ids))
            ).all()
        )

    def location_for(h: Hand) -> str | None:
        return h.location or (session_locations.get(h.session_id) if h.session_id else None)

    def currency_for(h: Hand) -> str:
        if h.group_id is not None:
            return group_currencies.get(h.group_id) or "ILS"
        return user_currencies.get(h.logged_by) or "ILS"

    return [
        HandSummary(
            id=h.id,
            group_id=h.group_id,
            game_type=h.game_type,
            board=h.board,
            pot=h.pot,
            currency=currency_for(h),
            tags=h.tags,
            winning_hand=h.winning_hand,
            winner_name=winner_label(h.id),
            location=location_for(h),
            player_count=counts.get(h.id, 0),
            created_at=h.created_at,
        )
        for h in hands
    ]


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
    return _summaries(db, hands)


@router.post("/me/hands", response_model=HandOut, status_code=status.HTTP_201_CREATED)
def create_personal_hand(
    body: PersonalHandCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HandOut:
    """Log a hand straight to the user's personal folder (no group)."""
    hand = Hand(
        group_id=None,
        session_id=None,
        logged_by=user.id,
        game_type=body.game_type,
        board=body.board,
        pot=body.pot,
        tags=body.tags,
        notes=body.notes,
        winning_hand=body.winning_hand,
        location=body.location,
        photo_url=body.photo_url,
    )
    db.add(hand)
    db.flush()
    equities = street_equities(body.board, [p.hole_cards for p in body.players])
    for i, p in enumerate(body.players):
        db.add(
            HandPlayer(
                hand_id=hand.id,
                user_id=None,  # personal hands track names, not memberships
                name=p.name,
                hole_cards=p.hole_cards,
                won=p.won,
                hand_description=p.hand_description,
                position=i,
                equity_by_street=equities[i],
            )
        )
    db.commit()
    db.refresh(hand)
    return _hand_out(db, hand)


@router.get("/me/hands", response_model=list[HandSummary])
def list_personal_hands(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[HandSummary]:
    """The user's personal folder: hands they logged that are either personal-only
    (no group) or group hands they ticked to also keep in their folder."""
    hands = db.scalars(
        select(Hand)
        .where(
            Hand.logged_by == user.id,
            or_(Hand.group_id.is_(None), Hand.saved_to_personal.is_(True)),
        )
        .order_by(Hand.created_at.desc())
    ).all()
    return _summaries(db, hands)


@router.get("/hands/{hand_id}", response_model=HandOut)
def get_hand(
    hand_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HandOut:
    hand = db.get(Hand, hand_id)
    if hand is None or not _can_view_hand(db, hand, user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hand not found")
    return _hand_out(db, hand)


@router.patch("/hands/{hand_id}", response_model=HandOut)
def update_hand(
    hand_id: uuid.UUID,
    body: HandUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: MediaStorage = Depends(get_media_storage),
) -> HandOut:
    """Edit a logged hand (the logger only). Fully replaces the editable fields
    and the player set, then invalidates the cached card image."""
    hand = db.get(Hand, hand_id)
    if hand is None or not _can_edit_hand(hand, user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hand not found")

    # On a group hand, a player mapped to a user must be a member of that group.
    if hand.group_id is not None:
        for p in body.players:
            if p.user_id is not None and _member(db, hand.group_id, p.user_id) is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="That player isn't in this group"
                )

    hand.game_type = body.game_type
    hand.board = body.board
    hand.pot = body.pot
    hand.tags = body.tags
    hand.notes = body.notes
    hand.winning_hand = body.winning_hand
    if hand.group_id is None:
        hand.location = body.location  # personal hands note their own location
    elif body.save_to_personal is not None:
        hand.saved_to_personal = body.save_to_personal

    db.execute(delete(HandPlayer).where(HandPlayer.hand_id == hand.id))
    db.flush()
    equities = street_equities(body.board, [p.hole_cards for p in body.players])
    for i, p in enumerate(body.players):
        db.add(
            HandPlayer(
                hand_id=hand.id,
                user_id=p.user_id if hand.group_id is not None else None,
                name=p.name,
                hole_cards=p.hole_cards,
                won=p.won,
                hand_description=p.hand_description,
                position=i,
                equity_by_street=equities[i],
            )
        )

    # Its picture is kept under this time, so every replica draws a new one.
    hand.updated_at = datetime.now(UTC)
    _invalidate_card_image(storage, hand_id)
    db.commit()
    db.refresh(hand)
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
    The cache key has the time of the last edit and the group's currency, so changing
    either renders a fresh image.
    """
    hand = db.get(Hand, hand_id)
    if hand is None or not _can_view_hand(db, hand, user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hand not found")

    currency = _currency_for(db, hand)
    key = f"hands/{hand_id}-{hand.updated_at.timestamp()}-{currency}.png"
    png = storage.load(key)
    if png is None:
        players = db.scalars(
            select(HandPlayer).where(HandPlayer.hand_id == hand.id).order_by(HandPlayer.position)
        ).all()
        table = db.get(Group, hand.group_id) if hand.group_id else None
        beat = bad_beat(players)
        png = card_image.render_hand(
            hand.board,
            [
                card_image.Seat(p.name, p.hole_cards, p.won, p.hand_description, p.user_id)
                for p in players
            ],
            hand.pot,
            currency,
            game=hand.game_type,
            cloth=palette.cloth_for(table.id if table else "personal"),
            looks=palette.chip_looks(_who_sits_there(db, table.id)) if table else {},
            place=table.name if table else hand.location,
            beat=(players[beat.seat].name, str(beat)) if beat else None,
        )
        try:
            storage.save(key, png, "image/png")
        except OSError as error:  # only a cache: it can always be drawn again
            log.warning("Couldn't keep the picture of a hand: %s", error)
    return Response(content=png, media_type="image/png")
