"""The odds calculator. Nothing is stored, so it is a plain GET the client can cache."""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.deps import get_current_user_id
from app.schemas import OddsOut
from app.services import odds

router = APIRouter(tags=["odds"])


@router.get("/odds", response_model=OddsOut, dependencies=[Depends(get_current_user_id)])
def get_odds(
    hand: Annotated[
        list[str],
        Query(
            min_length=2,
            max_length=10,
            description="One per player, like AS,KD. Leave empty for unknown cards.",
        ),
    ],
    game: Literal["holdem", "omaha", "omaha5", "omaha6"] = "holdem",
    board: str = "",
) -> OddsOut:
    community = _split(board)
    if len(community) not in (0, 3, 4, 5):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The board has no cards yet, or 3 to 5",
        )
    try:
        result = odds.calculate([_split(h) for h in hand], community, game)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    return OddsOut.model_validate(result, from_attributes=True)


def _split(cards: str) -> list[str]:
    return [card for card in cards.split(",") if card]
