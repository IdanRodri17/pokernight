"""The blinds a table saved for its tournaments (Phase 4).

The clock itself runs on the host's phone, so it doesn't stop when the connection does.
Everybody at the table can use these blinds; the host looks after them.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.group import ROLE_HOST, STATUS_ACTIVE, GroupMember
from app.models.tournament import BlindStructure
from app.models.user import User
from app.schemas import BlindStructureIn, BlindStructureOut

router = APIRouter(tags=["tournaments"])


def _require_member(
    db: Session, group_id: uuid.UUID, user: User, *, host: bool = False
) -> None:
    member = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user.id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    if host and member.role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can change the blinds"
        )


def _hosted_structure(db: Session, structure_id: uuid.UUID, user: User) -> BlindStructure:
    structure = db.get(BlindStructure, structure_id)
    if structure is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    _require_member(db, structure.group_id, user, host=True)
    return structure


@router.get("/groups/{group_id}/blind-structures", response_model=list[BlindStructureOut])
def list_structures(
    group_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_member(db, group_id, user)
    return db.scalars(
        select(BlindStructure)
        .where(BlindStructure.group_id == group_id)
        .order_by(BlindStructure.name, BlindStructure.id)
    ).all()


@router.post(
    "/groups/{group_id}/blind-structures",
    response_model=BlindStructureOut,
    status_code=status.HTTP_201_CREATED,
)
def create_structure(
    group_id: uuid.UUID,
    body: BlindStructureIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_member(db, group_id, user, host=True)
    structure = BlindStructure(group_id=group_id, **body.model_dump())
    db.add(structure)
    db.commit()
    return structure


@router.put("/blind-structures/{structure_id}", response_model=BlindStructureOut)
def update_structure(
    structure_id: uuid.UUID,
    body: BlindStructureIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    structure = _hosted_structure(db, structure_id, user)
    structure.name = body.name
    structure.levels = body.model_dump()["levels"]
    db.commit()
    return structure


@router.delete("/blind-structures/{structure_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_structure(
    structure_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    db.delete(_hosted_structure(db, structure_id, user))
    db.commit()
