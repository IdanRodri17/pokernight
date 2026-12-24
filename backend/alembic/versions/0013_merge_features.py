"""one line of migrations again, after five features that each brought their own

Revision ID: 0013
Revises: 0012_expenses, 0012_feed, 0012_game_nights, 0012_omaha, 0012_tournaments
Create Date: 2026-12-24
"""
from typing import Sequence, Union

revision: str = "0013"
down_revision: Union[str, Sequence[str], None] = (
    "0012_expenses",
    "0012_feed",
    "0012_game_nights",
    "0012_omaha",
    "0012_tournaments",
)
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
