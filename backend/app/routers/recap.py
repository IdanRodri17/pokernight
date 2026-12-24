"""Year in review: one player's poker year, as numbers and as a picture to share."""
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.hand import Hand
from app.models.user import User
from app.schemas import RecapFriend, RecapMonth, RecapNight, RecapOut, RecapTable
from app.services.my_results import in_one_currency, most_nights_with, played_results
from app.services.recap import build_recap
from app.services.recap_image import render_recap

router = APIRouter(prefix="/me/recap", tags=["recap"])

Year = Query(ge=2000, le=2100)


@router.get("", response_model=RecapOut)
def my_recap(
    year: int = Year,
    currency: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecapOut:
    everything = played_results(db, user)
    shown, currencies, results = in_one_currency(
        [r for r in everything if r.played_on.year == year], user.currency, currency
    )
    recap = build_recap(results, year)
    best, table = recap.best_night, recap.usual_table
    friend = most_nights_with(db, user.id, results)
    return RecapOut(
        year=year,
        years=sorted({r.played_on.year for r in everything}, reverse=True),
        currency=shown,
        currencies=currencies,
        games=recap.games,
        wins=recap.wins,
        net=recap.net,
        best_run=recap.best_run,
        best_night=best
        and RecapNight(date=best.played_on, name=best.title or best.location, net=best.net),
        usual_table=table and RecapTable(group_id=table[0], name=table[1]),
        most_nights_with=friend
        and RecapFriend(user_id=friend[0].id, name=friend[0].display_name, nights=friend[1]),
        hands_logged=db.scalar(
            select(func.count())
            .select_from(Hand)
            .where(
                Hand.logged_by == user.id,
                Hand.created_at >= datetime(year, 1, 1, tzinfo=UTC),
                Hand.created_at < datetime(year + 1, 1, 1, tzinfo=UTC),
            )
        ),
        months=[RecapMonth(net=m.net, games=m.games) for m in recap.months],
    )


@router.get("/image")
def my_recap_image(
    year: int = Year,
    currency: str | None = None,
    amounts: bool = True,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """The year as a picture to share; `amounts=false` leaves out every sum of money."""
    played = [r for r in played_results(db, user) if r.played_on.year == year]
    shown, _, results = in_one_currency(played, user.currency, currency)
    if not results:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"No games in {year}")
    png = render_recap(
        build_recap(results, year), user.id, user.display_name, shown, amounts=amounts
    )
    # Drawn fresh every time: the next game changes it.
    return Response(png, media_type="image/png", headers={"Cache-Control": "private, no-store"})
