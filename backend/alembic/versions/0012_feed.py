"""reactions and comments on feed events

Revision ID: 0012_feed
Revises: 0011
Create Date: 2026-12-24
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0012_feed"
down_revision: Union[str, None] = "0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table(name: str, content: str, *constraints: sa.Constraint) -> None:
    op.create_table(
        name,
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("feed_event_id", sa.Uuid(), sa.ForeignKey("feed_events.id"), nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column(content, sa.Text(), nullable=False),
        *(
            sa.Column(
                column, sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
            )
            for column in ("created_at", "updated_at")
        ),
        *constraints,
    )


def upgrade() -> None:
    _table(
        "reactions",
        "emoji",
        sa.UniqueConstraint(
            "feed_event_id", "user_id", "emoji", name="uq_reactions_event_user_emoji"
        ),
    )
    _table("comments", "text")
    op.create_index("ix_comments_feed_event_id", "comments", ["feed_event_id"])


def downgrade() -> None:
    op.drop_table("comments")
    op.drop_table("reactions")
