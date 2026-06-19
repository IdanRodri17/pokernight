"""Feed event emission — centralized so the rules live in one place (per the
spec). Events are auto-generated on group activity. `emit` only stages the row;
the caller commits within its own transaction so the event and the action that
produced it are atomic.
"""
import uuid

from sqlalchemy.orm import Session

from app.models.feed_event import TYPE_HAND_LOGGED, TYPE_SESSION_RESULT, FeedEvent

__all__ = ["emit", "TYPE_HAND_LOGGED", "TYPE_SESSION_RESULT"]


def emit(
    db: Session, group_id: uuid.UUID, event_type: str, payload: dict
) -> FeedEvent:
    event = FeedEvent(group_id=group_id, type=event_type, payload=payload)
    db.add(event)
    return event
