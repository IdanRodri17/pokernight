"""Public (no-auth) guest winner identifier — proxies to the PokerVision service.

This is the conversion hook: a visitor can read a table and see the winner with
no account, then is nudged to sign up.
"""
from fastapi import APIRouter, File, HTTPException, UploadFile, status

from app.config import settings
from app.schemas import GuestEvaluateRequest, GuestPlayer, GuestWinnerResult
from app.services import pokervision

router = APIRouter(prefix="/public", tags=["public"])

# Best-effort content-type allowlist; octet-stream is allowed because mobile/HEIC
# uploads often arrive that way. The size cap below is the real DoS guard.
ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "application/octet-stream",
}


def _to_result(data: dict) -> GuestWinnerResult:
    """Map a PokerVision response into PokerNight's guest result shape."""
    analysis = data.get("game_analysis") or {}
    players = [
        GuestPlayer(
            name=p.get("name", ""),
            hole_cards=p.get("hole_cards", []),
            hand_description=p.get("hand_description"),
        )
        for p in analysis.get("players", [])
    ]
    winner = analysis.get("winner") or {}
    return GuestWinnerResult(
        players=players,
        community_cards=analysis.get("community_cards", []),
        winner_name=winner.get("name"),
        winning_hand=winner.get("winning_hand"),
        tie=analysis.get("tie", False),
        photo_quality=data.get("photo_quality"),
        cards_detected=data.get("cards_detected") or [],
    )


@router.post("/winner", response_model=GuestWinnerResult)
def guest_winner(file: UploadFile = File(...)) -> GuestWinnerResult:
    if file.content_type and file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Please upload an image (JPEG, PNG, WebP, or HEIC).",
        )
    # Read at most max_upload_bytes + 1 so an oversized body never fully buffers.
    content = file.file.read(settings.max_upload_bytes + 1)
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Empty upload"
        )
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image is too large (max 10 MB).",
        )
    try:
        data = pokervision.detect_from_image(file.filename, content, file.content_type)
    except pokervision.PokerVisionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        )
    return _to_result(data)


@router.post("/evaluate-winner", response_model=GuestWinnerResult)
def guest_evaluate(body: GuestEvaluateRequest) -> GuestWinnerResult:
    try:
        data = pokervision.evaluate(
            body.player1_cards, body.community_cards, body.player2_cards
        )
    except pokervision.PokerVisionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        )
    return _to_result(data)
