"""Cash session models (Phase 1, Step 4).

Money is stored as integer minor units (agorot/cents) — never floats.
The ORM class is GameSession to avoid clashing with sqlalchemy.orm.Session.
"""
import uuid
from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID

TYPE_CASH = "cash"
TYPE_TOURNAMENT = "tournament"
STATUS_OPEN = "open"
STATUS_SETTLING = "settling"
STATUS_CLOSED = "closed"


class GameSession(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "sessions"

    group_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("groups.id"), nullable=False, index=True
    )
    type: Mapped[str] = mapped_column(Text, nullable=False, default=TYPE_CASH)
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str | None] = mapped_column(Text, nullable=True)
    played_on: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(Text, nullable=False, default=STATUS_OPEN)
    created_by: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False
    )
    closed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class SessionPlayer(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "session_players"
    __table_args__ = (
        UniqueConstraint("session_id", "user_id", name="uq_session_players_session_user"),
    )

    session_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("sessions.id"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False, index=True
    )
    cash_out: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class BuyIn(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "buy_ins"

    session_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("sessions.id"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False, index=True
    )
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
