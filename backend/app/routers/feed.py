"""Group activity feed (Phase 2 foundation).

Auto-generated events for a group (currently hand_logged). Read-only and
membership-gated (404, never 403, for non-members). Reactions/comments and the
richer event types come with the full Phase 2 feed.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.feed_event import FeedEvent
from app.models.group import STATUS_ACTIVE, GroupMember
from app.models.user import User
from app.schemas import FeedEventOut

router = APIRouter(tags=["feed"])


@router.get("/groups/{group_id}/feed", response_model=list[FeedEventOut])
def group_feed(
    group_id: uuid.UUID,
    limit: int = 50,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FeedEventOut]:
    member = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user.id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    events = db.scalars(
        select(FeedEvent)
        .where(FeedEvent.group_id == group_id)
        .order_by(FeedEvent.created_at.desc())
        .limit(max(1, min(limit, 100)))
    ).all()
    return [FeedEventOut.model_validate(e) for e in events]
