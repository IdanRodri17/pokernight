"""Personal bankroll entry model (Phase 1B).

A user's manually-logged result for a game **not** run through a group session
(the solo-onramp / personal-tracker source). Money is stored as integer minor
units (agorot/cents) — never floats. `net` is required; `buy_in`/`cash_out` are
optional, and when both are present `net` must equal `cash_out - buy_in`.
"""
import uuid
from datetime import date

from sqlalchemy import BigInteger, Date, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID


class PersonalEntry(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "personal_entries"

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False, index=True
    )
    played_on: Mapped[date] = mapped_column(Date, nullable=False)
    location: Mapped[str] = mapped_column(Text, nullable=False)
    game_type: Mapped[str | None] = mapped_column(Text, nullable=True)
    stakes: Mapped[str | None] = mapped_column(Text, nullable=True)
    buy_in: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    cash_out: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    net: Mapped[int] = mapped_column(BigInteger, nullable=False)
    duration_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
