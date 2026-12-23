"""planned games and their answers

Revision ID: 0012_game_nights
Revises: 0011
Create Date: 2026-12-24
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0012_game_nights"
down_revision: Union[str, None] = "0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column(
            name, sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        )
        for name in ("created_at", "updated_at")
    ]


def upgrade() -> None:
    op.create_table(
        "game_nights",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("group_id", sa.Uuid(), sa.ForeignKey("groups.id"), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("location", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id"), nullable=True),
        *_timestamps(),
    )
    op.create_index("ix_game_nights_group_id", "game_nights", ["group_id"])
    op.create_table(
        "game_night_answers",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("game_night_id", sa.Uuid(), sa.ForeignKey("game_nights.id"), nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        *_timestamps(),
        sa.UniqueConstraint(
            "game_night_id", "user_id", name="uq_game_night_answers_night_user"
        ),
    )
    op.create_index(
        "ix_game_night_answers_game_night_id", "game_night_answers", ["game_night_id"]
    )


def downgrade() -> None:
    op.drop_table("game_night_answers")
    op.drop_table("game_nights")
