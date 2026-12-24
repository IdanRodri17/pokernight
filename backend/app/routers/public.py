"""Public (no-auth) guest winner identifier — proxies to the PokerVision service.

This is the conversion hook: a visitor can read a table and see the winner with
no account, then is nudged to sign up.
"""
from fastapi import APIRouter, File, HTTPException, Request, UploadFile, status

from app.schemas import GuestEvaluateRequest, GuestPlayer, GuestWinnerResult
from app.services import detection, limits, pokervision

router = APIRouter(prefix="/public", tags=["public"])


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
def guest_winner(request: Request, file: UploadFile = File(...)) -> GuestWinnerResult:
    address = limits.visitor(request)
    limits.photos.check(address)
    limits.photos.count(address)
    return _to_result(detection.detect_upload(file))


@router.post("/evaluate-winner", response_model=GuestWinnerResult)
def guest_evaluate(body: GuestEvaluateRequest) -> GuestWinnerResult:
    try:
        data = pokervision.evaluate(
            body.player1_cards, body.community_cards, body.player2_cards
        )
    except pokervision.PokerVisionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    return _to_result(data)
