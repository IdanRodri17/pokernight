"""Hand logger (Phase 3).

Step 11: POST /hands/detect runs an authenticated photo upload through the
shared detection path (app.services.detection — the same module the public
guest-winner route uses) and returns the structured board + per-player hole
cards plus a photo-quality verdict the client uses to gate a retake before
saving. Detection is stateless — it writes nothing and isn't group-scoped
(persisting a confirmed hand is Step 12).
"""
from fastapi import APIRouter, Depends, File, UploadFile

from app.deps import get_current_user
from app.models.user import User
from app.schemas import HandDetectPlayer, HandDetectResult, HandPhotoQuality
from app.services import detection

router = APIRouter(tags=["hands"])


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
