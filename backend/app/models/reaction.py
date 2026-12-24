"""What the group says about a feed event: emoji reactions and comments."""
import uuid

from sqlalchemy import ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID


class Reaction(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "reactions"
    __table_args__ = (
        UniqueConstraint(
            "feed_event_id", "user_id", "emoji", name="uq_reactions_event_user_emoji"
        ),
    )

    feed_event_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("feed_events.id"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False
    )
    emoji: Mapped[str] = mapped_column(Text, nullable=False)


class Comment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "comments"

    feed_event_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("feed_events.id"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)
