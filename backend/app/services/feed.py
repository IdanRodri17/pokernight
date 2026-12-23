"""Feed event emission — centralized so the rules live in one place (per the
spec). Events are auto-generated on group activity. `emit` only stages the row;
the caller commits within its own transaction so the event and the action that
produced it are atomic.
"""
import uuid

from sqlalchemy.orm import Session

from app.models.feed_event import TYPE_HAND_LOGGED, TYPE_SESSION_RESULT, FeedEvent
from app.models.session import GameSession

__all__ = ["emit", "emit_session_result", "TYPE_HAND_LOGGED", "TYPE_SESSION_RESULT"]


def emit(
    db: Session, group_id: uuid.UUID, event_type: str, payload: dict
) -> FeedEvent:
    event = FeedEvent(group_id=group_id, type=event_type, payload=payload)
    db.add(event)
    return event


def emit_session_result(
    db: Session, session: GameSession, results: list[tuple[str, int]], buy_ins: int
) -> None:
    """Tell the group who won the night. `results` holds each player's name and net.

    Only the winner is named: the feed is for bragging, not for shaming."""
    if not results:
        return  # nobody was cashed out, so there is no result to tell
    won = max(net for _, net in results)
    emit(
        db,
        session.group_id,
        TYPE_SESSION_RESULT,
        {
            "session_id": str(session.id),
            "played_on": session.played_on.isoformat(),
            "winners": [name for name, net in results if net == won] if won > 0 else [],
            "won": won,
            "players": len(results),
            "buy_ins": buy_ins,
        },
    )
