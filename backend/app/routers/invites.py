"""Public preview of a group invite: what a friend sees before having an account."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.group import ROLE_HOST, STATUS_ACTIVE, Group, GroupMember
from app.schemas import InvitePreview

router = APIRouter(prefix="/invites", tags=["invites"])


@router.get("/{code}", response_model=InvitePreview)
def invite_preview(code: str, db: Session = Depends(get_db)) -> InvitePreview:
    """Who is inviting to what, and nothing else: anyone with the link can read this."""
    group = db.scalar(select(Group).where(Group.invite_code == code.strip().upper()))
    if group is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid invite code")
    members = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group.id, GroupMember.status == STATUS_ACTIVE
        )
    ).all()
    return InvitePreview(
        group_id=group.id,
        group_name=group.name,
        host=next((m for m in members if m.role == ROLE_HOST), None),
        member_count=len(members),
    )
