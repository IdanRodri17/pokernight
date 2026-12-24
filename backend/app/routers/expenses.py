"""Shared expenses of a night. They join the poker results in "who pays whom"."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.expense import Expense
from app.models.group import ROLE_HOST, STATUS_ACTIVE, GroupMember
from app.models.session import STATUS_OPEN, GameSession
from app.models.settlement import STATUS_PAID, Settlement
from app.models.user import User
from app.schemas import ExpenseCreate, ExpenseOut, GroupPlayer
from app.services.settle_up import settle

router = APIRouter(tags=["expenses"])


def _member(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


def _not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")


def _night_to_change(
    db: Session, session_id: uuid.UUID, user: User
) -> tuple[GameSession, GroupMember]:
    """The night, locked, if the caller may change its expenses now."""
    session = db.scalar(
        select(GameSession).where(GameSession.id == session_id).with_for_update()
    )
    member = session and _member(db, session.group_id, user.id)
    if member is None:
        raise _not_found()
    if session.status != STATUS_OPEN:
        if member.role != ROLE_HOST:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="The night is closed, so only the host can change its expenses",
            )
        paid = select(Settlement.id).where(
            Settlement.session_id == session.id, Settlement.status == STATUS_PAID
        )
        if db.scalar(paid.limit(1)) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Someone has already paid. Undo that payment first, because this "
                "changes who pays whom.",
            )
    return session, member


def _save(db: Session, session: GameSession) -> None:
    if session.status != STATUS_OPEN:
        settle(db, session)
    db.commit()


def _can_remove(expense: Expense, session: GameSession, member: GroupMember) -> bool:
    if member.role == ROLE_HOST:
        return True
    return session.status == STATUS_OPEN and member.user_id in (
        expense.created_by,
        expense.paid_by,
    )


def _out(
    db: Session, expenses: list[Expense], session: GameSession, member: GroupMember
) -> list[ExpenseOut]:
    in_group = select(GroupMember.user_id, GroupMember.display_name).where(
        GroupMember.group_id == session.group_id
    )
    names = dict(db.execute(in_group).tuples().all())

    def player(user_id: uuid.UUID) -> GroupPlayer:
        return GroupPlayer(user_id=user_id, display_name=names.get(user_id, "Unknown"))

    return [
        ExpenseOut(
            id=e.id,
            description=e.description,
            amount=e.amount,
            paid_by=player(e.paid_by),
            split_between=e.split_between and [player(uuid.UUID(p)) for p in e.split_between],
            can_remove=_can_remove(e, session, member),
        )
        for e in expenses
    ]


@router.get("/sessions/{session_id}/expenses", response_model=list[ExpenseOut])
def list_expenses(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ExpenseOut]:
    session = db.get(GameSession, session_id)
    member = session and _member(db, session.group_id, user.id)
    if member is None:
        raise _not_found()
    expenses = db.scalars(
        select(Expense).where(Expense.session_id == session_id).order_by(Expense.created_at)
    ).all()
    return _out(db, expenses, session, member)


@router.post(
    "/sessions/{session_id}/expenses",
    response_model=ExpenseOut,
    status_code=status.HTTP_201_CREATED,
)
def add_expense(
    session_id: uuid.UUID,
    body: ExpenseCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExpenseOut:
    session, member = _night_to_change(db, session_id, user)
    paid_by = body.paid_by or user.id
    people = body.split_between and list(dict.fromkeys(body.split_between))
    for person in {paid_by, *(people or [])}:
        if _member(db, session.group_id, person) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="That player isn't in this group"
            )
    expense = Expense(
        session_id=session.id,
        description=body.description,
        amount=body.amount,
        paid_by=paid_by,
        split_between=people and [str(person) for person in people],
        created_by=user.id,
    )
    db.add(expense)
    _save(db, session)
    return _out(db, [expense], session, member)[0]


@router.delete("/expenses/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_expense(
    expense_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    expense = db.get(Expense, expense_id)
    if expense is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found")
    session, member = _night_to_change(db, expense.session_id, user)
    if not _can_remove(expense, session, member):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the host, or whoever paid or added it, can remove this",
        )
    db.delete(expense)
    _save(db, session)
