"""User account model."""
from sqlalchemy import Boolean, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The user's preferred currency, used for their personal hands + bankroll
    # (group money uses the group's own currency).
    currency: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'ILS'"), default="ILS"
    )
    # A guest is a host-managed placeholder (no real login) added to a group.
    is_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
