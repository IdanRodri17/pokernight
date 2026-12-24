"""User account model."""
from sqlalchemy import Boolean, Integer, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("email", name="uq_users_email"),)

    email: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    # Counts up with every new password. Logins made with an older one stop working.
    password_version: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0"), default=0
    )
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The user's preferred currency, used for their personal hands + bankroll
    # (group money uses the group's own currency).
    currency: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'ILS'"), default="ILS"
    )
    # A guest is a host-managed placeholder (no real login) added to a group.
    is_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Made up for somebody who is only looking around, like the friends at their table.
    # Deleted after a day, with everything that hangs on it (see services/demo.py).
    is_demo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false"), default=False
    )
