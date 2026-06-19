"""Feed event model (Phase 2 foundation, introduced for the hand_logged event).

Auto-generated group activity items (never manually posted). `type` is a plain
string constant; `payload` is type-specific JSON (portable across Postgres/SQLite,
matching the rest of the hand/bankroll models). Reactions/comments come later.
"""
import uuid

from sqlalchemy import JSON, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID

TYPE_HAND_LOGGED = "hand_logged"
TYPE_SESSION_RESULT = "session_result"


class FeedEvent(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "feed_events"

    group_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("groups.id"), nullable=False, index=True
    )
    type: Mapped[str] = mapped_column(Text, nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
