"""Facts about poker nights that several screens show, each read in one query."""
import uuid
from collections import defaultdict
from collections.abc import Collection

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.models.session import BuyIn, SessionPlayer


def bought_in(db: Session, night_ids: Collection[uuid.UUID]) -> dict[uuid.UUID, int]:
    """All the money that came to the table, per night."""
    rows = db.execute(
        select(BuyIn.session_id, func.sum(BuyIn.amount))
        .where(BuyIn.session_id.in_(night_ids))
        .group_by(BuyIn.session_id)
    )
    return {night: int(total) for night, total in rows}


def player_counts(db: Session, night_ids: Collection[uuid.UUID]) -> dict[uuid.UUID, int]:
    rows = db.execute(
        select(SessionPlayer.session_id, func.count())
        .where(SessionPlayer.session_id.in_(night_ids))
        .group_by(SessionPlayer.session_id)
    )
    return dict(rows.tuples().all())


def nets(
    db: Session, night_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, dict[uuid.UUID, int]]:
    """What each player won or lost, per night. Without a cash-out there is no result."""
    bought = (
        select(BuyIn.session_id, BuyIn.user_id, func.sum(BuyIn.amount).label("total"))
        .where(BuyIn.session_id.in_(night_ids))
        .group_by(BuyIn.session_id, BuyIn.user_id)
        .subquery()
    )
    rows = db.execute(
        select(
            SessionPlayer.session_id,
            SessionPlayer.user_id,
            SessionPlayer.cash_out - func.coalesce(bought.c.total, 0),
        )
        .outerjoin(
            bought,
            and_(
                bought.c.session_id == SessionPlayer.session_id,
                bought.c.user_id == SessionPlayer.user_id,
            ),
        )
        .where(SessionPlayer.session_id.in_(night_ids), SessionPlayer.cash_out.is_not(None))
    )
    result: dict[uuid.UUID, dict[uuid.UUID, int]] = defaultdict(dict)
    for night, player, net in rows:
        result[night][player] = int(net)
    return result
