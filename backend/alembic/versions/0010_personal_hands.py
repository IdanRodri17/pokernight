"""personal hands: nullable group_id + location + saved_to_personal

Revision ID: 0010
Revises: 0009
Create Date: 2026-06-19
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: Union[str, None] = "0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("hands", "group_id", existing_type=sa.Uuid(), nullable=True)
    op.add_column("hands", sa.Column("location", sa.Text(), nullable=True))
    op.add_column(
        "hands",
        sa.Column(
            "saved_to_personal",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.create_index("ix_hands_logged_by", "hands", ["logged_by"])


def downgrade() -> None:
    # Personal hands only exist because of this migration; drop them before
    # restoring the NOT NULL on group_id (and before dropping columns, so a
    # failed SET NOT NULL can't leave a half-reverted schema).
    op.execute("DELETE FROM hands WHERE group_id IS NULL")
    op.alter_column("hands", "group_id", existing_type=sa.Uuid(), nullable=False)
    op.drop_index("ix_hands_logged_by", table_name="hands")
    op.drop_column("hands", "saved_to_personal")
    op.drop_column("hands", "location")
