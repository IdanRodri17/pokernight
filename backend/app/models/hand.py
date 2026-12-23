"""Hand logger models (Phase 3, Step 12).

A logged poker hand (board + each player's hole cards) saved from a showdown
photo. Cards are PokerVision codes like "AS"/"TD". `board`, `tags`, `hole_cards`
and `equity_by_street` use the portable JSON type (a Postgres json column; on the
SQLite test DB it round-trips as JSON-encoded text) rather than Postgres ARRAY /
JSONB, so the in-memory test harness works unchanged.
"""
import uuid

from sqlalchemy import JSON, BigInteger, Boolean, ForeignKey, Integer, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID

# The known hand tags the UI offers; stored free-form so new ones don't need a migration.
TAG_BAD_BEAT = "bad_beat"
TAG_HERO_CALL = "hero_call"
TAG_BLUFF = "bluff"


class Hand(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "hands"

    # NULL for a personal-only hand (logged to the user's own folder, no group).
    group_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("groups.id"), nullable=True, index=True
    )
    session_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("sessions.id"), nullable=True, index=True
    )
    logged_by: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=False, index=True
    )
    # holdem / omaha / omaha5 / omaha6 (see services/evaluator.py)
    game_type: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'holdem'"), default="holdem"
    )
    board: Mapped[list] = mapped_column(JSON, nullable=False, default=list)  # 3-5 cards
    pot: Mapped[int | None] = mapped_column(BigInteger, nullable=True)  # minor units
    tags: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    winning_hand: Mapped[str | None] = mapped_column(Text, nullable=True)  # e.g. "Two Pair"
    photo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Free-text "where it was" — set by the logger on personal hands; group hands
    # fall back to their session's location.
    location: Mapped[str | None] = mapped_column(Text, nullable=True)
    # A group hand the logger chose to also keep in their personal folder.
    saved_to_personal: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false"), default=False
    )


class HandPlayer(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "hand_players"

    hand_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("hands.id"), nullable=False, index=True
    )
    # nullable: a player may be a non-member identified only by name.
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(Text, nullable=False)
    # 2 cards in Hold'em, 4 to 6 in Omaha, empty if never shown.
    hole_cards: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    hand_description: Mapped[str | None] = mapped_column(Text, nullable=True)  # e.g. "Two Pair"
    won: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false"), default=False
    )
    # Insertion order within the hand, so players render as the user entered them
    # (sibling rows share a created_at, so that can't order them deterministically).
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # {flop: x, turn: y} — populated by the bad-beat meter (Step 15).
    equity_by_street: Mapped[dict | None] = mapped_column(JSON, nullable=True)
