"""hands remember which game was played

Revision ID: 0012_omaha
Revises: 0011
Create Date: 2026-12-24
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0012_omaha"
down_revision: Union[str, None] = "0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Every hand logged so far was Hold'em.
    op.add_column(
        "hands",
        sa.Column("game_type", sa.Text(), server_default=sa.text("'holdem'"), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("hands", "game_type")
