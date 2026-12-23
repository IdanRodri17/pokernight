"""Planned games and who is coming. A session exists only once play has started."""
import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID, UTCDateTime

ANSWER_GOING = "going"
ANSWER_MAYBE = "maybe"
ANSWER_OUT = "out"


class GameNight(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "game_nights"

    group_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("groups.id"), nullable=False, index=True
    )
    starts_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)
    location: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False
    )
    # Set when play starts; from then on the night is that session.
    session_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("sessions.id"), nullable=True
    )


class GameNightAnswer(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "game_night_answers"
    __table_args__ = (
        UniqueConstraint("game_night_id", "user_id", name="uq_game_night_answers_night_user"),
    )

    game_night_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("game_nights.id"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False
    )
    answer: Mapped[str] = mapped_column(Text, nullable=False)
