"""The blinds a table plays its tournaments with (Phase 4)."""
import uuid

from sqlalchemy import JSON, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import GUID


class BlindStructure(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "blind_structures"

    group_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("groups.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(Text, nullable=False)
    levels: Mapped[list] = mapped_column(JSON, nullable=False)  # see schemas.BlindLevel
