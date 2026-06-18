"""add hands.winning_hand and hand_players.hand_description

Revision ID: 0008
Revises: 0007
Create Date: 2026-06-18
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: Union[str, None] = "0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("hands", sa.Column("winning_hand", sa.Text(), nullable=True))
    op.add_column("hand_players", sa.Column("hand_description", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("hand_players", "hand_description")
    op.drop_column("hands", "winning_hand")
