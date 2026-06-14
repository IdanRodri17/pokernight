"""Client for the external PokerVision detection/evaluation service.

PokerNight does not run the ML model itself — it calls the deployed PokerVision
service over HTTP, keeping this API image light (no torch/ultralytics).
"""
import httpx

from app.config import settings

# The Hugging Face free-tier Space can cold-start, so allow a generous read timeout.
_TIMEOUT = httpx.Timeout(connect=10.0, read=90.0, write=30.0, pool=10.0)


class PokerVisionError(Exception):
    """Raised when the PokerVision service is unreachable or returns an error."""


def detect_from_image(
    filename: str | None, content: bytes, content_type: str | None
) -> dict:
    """POST an image to PokerVision /upload and return the parsed analysis."""
    files = {
        "file": (filename or "upload.jpg", content, content_type or "application/octet-stream")
    }
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            resp = client.post(f"{settings.pokervision_url}/upload", files=files)
    except httpx.RequestError as exc:
        raise PokerVisionError("The card-reading service is unreachable.") from exc
    if resp.status_code != 200:
        raise PokerVisionError(
            f"The card-reading service returned {resp.status_code}."
        )
    try:
        return resp.json()
    except ValueError as exc:
        raise PokerVisionError(
            "The card-reading service returned an invalid response."
        ) from exc


def evaluate(
    player1_cards: list[str], community_cards: list[str], player2_cards: list[str]
) -> dict:
    """POST corrected cards to PokerVision /evaluate-winner and return the result."""
    payload = {
        "player1_cards": player1_cards,
        "community_cards": community_cards,
        "player2_cards": player2_cards,
    }
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            resp = client.post(
                f"{settings.pokervision_url}/evaluate-winner", json=payload
            )
    except httpx.RequestError as exc:
        raise PokerVisionError("The card-reading service is unreachable.") from exc
    if resp.status_code != 200:
        raise PokerVisionError(
            f"The card-reading service returned {resp.status_code}."
        )
    try:
        return resp.json()
    except ValueError as exc:
        raise PokerVisionError(
            "The card-reading service returned an invalid response."
        ) from exc
