"""Personal bankroll entries (Phase 1B, step 1B.1).

A user's manually-logged games (played elsewhere, not through a group session).
Every endpoint is scoped to the authenticated user resolved from the API JWT —
a user can never see or touch another user's entries (not-owner -> 404, so row
existence isn't leaked). Money is integer minor units.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.personal_entry import PersonalEntry
from app.models.user import User
from app.schemas import (
    PersonalEntryCreate,
    PersonalEntryOut,
    PersonalEntryUpdate,
)

router = APIRouter(prefix="/me", tags=["bankroll"])


def _own_entry(db: Session, entry_id: uuid.UUID, user_id: uuid.UUID) -> PersonalEntry:
    entry = db.get(PersonalEntry, entry_id)
    if entry is None or entry.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entry not found")
    return entry


@router.post(
    "/entries", response_model=PersonalEntryOut, status_code=status.HTTP_201_CREATED
)
def create_entry(
    body: PersonalEntryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PersonalEntryOut:
    entry = PersonalEntry(
        user_id=user.id,
        played_on=body.played_on,
        location=body.location,
        game_type=body.game_type,
        stakes=body.stakes,
        buy_in=body.buy_in,
        cash_out=body.cash_out,
        net=body.net,  # already resolved/validated by the schema
        duration_min=body.duration_min,
        notes=body.notes,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return PersonalEntryOut.model_validate(entry)


@router.get("/entries", response_model=list[PersonalEntryOut])
def list_entries(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[PersonalEntryOut]:
    rows = db.scalars(
        select(PersonalEntry)
        .where(PersonalEntry.user_id == user.id)
        .order_by(PersonalEntry.played_on.desc(), PersonalEntry.created_at.desc())
    ).all()
    return [PersonalEntryOut.model_validate(r) for r in rows]


@router.patch("/entries/{entry_id}", response_model=PersonalEntryOut)
def update_entry(
    entry_id: uuid.UUID,
    body: PersonalEntryUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PersonalEntryOut:
    entry = _own_entry(db, entry_id, user.id)
    entry.played_on = body.played_on
    entry.location = body.location
    entry.net = body.net  # already resolved/validated by the schema
    entry.buy_in = body.buy_in
    entry.cash_out = body.cash_out
    entry.game_type = body.game_type
    entry.stakes = body.stakes
    entry.duration_min = body.duration_min
    entry.notes = body.notes
    db.commit()
    db.refresh(entry)
    return PersonalEntryOut.model_validate(entry)


@router.delete("/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    entry = _own_entry(db, entry_id, user.id)
    db.delete(entry)
    db.commit()
