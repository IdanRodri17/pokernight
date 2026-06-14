"""ORM models package.

Import model modules here so Alembic autogenerate sees them on Base.metadata.
(No tables yet — the first models arrive with auth in P1.)
"""
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin  # noqa: F401
