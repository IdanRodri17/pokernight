"""Groups & membership endpoints (Phase 1, Step 3).

Auth'd; the caller is resolved from the API JWT. Reads require membership;
group edits and member removal are host-only.
"""
import secrets
import uuid
from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.group import (
    ROLE_HOST,
    ROLE_MEMBER,
    STATUS_ACTIVE,
    STATUS_REMOVED,
    Group,
    GroupMember,
)
from app.models.session import STATUS_CLOSED, STATUS_OPEN, GameSession
from app.models.user import User
from app.schemas import (
    GroupCard,
    GroupCreate,
    GroupDetail,
    GroupJoin,
    GroupMemberOut,
    GroupOut,
    GroupPlayer,
    GroupUpdate,
    GuestMemberCreate,
)
from app.services import nights

router = APIRouter(prefix="/groups", tags=["groups"])

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no ambiguous I/O/0/1


def _generate_code(n: int = 6) -> str:
    return "".join(secrets.choice(_CODE_ALPHABET) for _ in range(n))


def _unique_code(db: Session) -> str:
    for _ in range(10):
        code = _generate_code()
        if db.scalar(select(Group.id).where(Group.invite_code == code)) is None:
            return code
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not allocate an invite code",
    )


def _membership(
    db: Session, group_id: uuid.UUID, user_id: uuid.UUID, active_only: bool = True
) -> GroupMember | None:
    q = select(GroupMember).where(
        GroupMember.group_id == group_id, GroupMember.user_id == user_id
    )
    if active_only:
        q = q.where(GroupMember.status == STATUS_ACTIVE)
    return db.scalar(q)


def _require_host(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember:
    member = _membership(db, group_id, user_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    if member.role != ROLE_HOST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can do that"
        )
    return member


def _group_out(group: Group, role: str | None) -> GroupOut:
    return GroupOut(
        id=group.id,
        name=group.name,
        invite_code=group.invite_code,
        currency=group.currency,
        role=role,
    )


def _detail(db: Session, group: Group) -> GroupDetail:
    members = db.scalars(
        select(GroupMember)
        .where(GroupMember.group_id == group.id, GroupMember.status == STATUS_ACTIVE)
        .order_by(GroupMember.created_at, GroupMember.id)
    ).all()
    guest_ids = set(
        db.scalars(
            select(User.id).where(
                User.id.in_([m.user_id for m in members]), User.is_guest.is_(True)
            )
        ).all()
    )
    return GroupDetail(
        id=group.id,
        name=group.name,
        invite_code=group.invite_code,
        currency=group.currency,
        members=[
            GroupMemberOut(
                user_id=m.user_id,
                display_name=m.display_name,
                role=m.role,
                status=m.status,
                is_guest=m.user_id in guest_ids,
            )
            for m in members
        ],
    )


@router.post("", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
def create_group(
    body: GroupCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupOut:
    group = Group(
        name=body.name,
        currency=(body.currency or user.currency).upper(),
        invite_code=_unique_code(db),
        created_by=user.id,
    )
    db.add(group)
    db.flush()
    db.add(
        GroupMember(
            group_id=group.id,
            user_id=user.id,
            role=ROLE_HOST,
            display_name=user.display_name,
            status=STATUS_ACTIVE,
        )
    )
    db.commit()
    db.refresh(group)
    return _group_out(group, ROLE_HOST)


@router.post("/join", response_model=GroupOut)
def join_group(
    body: GroupJoin,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupOut:
    group = db.scalar(
        select(Group).where(Group.invite_code == body.invite_code.strip().upper())
    )
    if group is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid invite code")
    existing = _membership(db, group.id, user.id, active_only=False)
    if existing is not None:
        if existing.status == STATUS_REMOVED:
            existing.status = STATUS_ACTIVE
            db.commit()
        return _group_out(group, existing.role)
    db.add(
        GroupMember(
            group_id=group.id,
            user_id=user.id,
            role=ROLE_MEMBER,
            display_name=user.display_name,
            status=STATUS_ACTIVE,
        )
    )
    db.commit()
    return _group_out(group, ROLE_MEMBER)


@router.get("", response_model=list[GroupCard])
def my_groups(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[GroupCard]:
    rows = db.execute(
        select(Group, GroupMember.role)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .where(GroupMember.user_id == user.id, GroupMember.status == STATUS_ACTIVE)
        .order_by(Group.created_at.desc())
    ).all()
    group_ids = [group.id for group, _ in rows]
    games = db.scalars(
        select(GameSession)
        .where(GameSession.group_id.in_(group_ids))
        .order_by(GameSession.played_on, GameSession.created_at)
    ).all()
    # Two open nights are unusual; the newest one is the one being played.
    open_nights = {g.group_id: g.id for g in games if g.status == STATUS_OPEN}
    last_played = {g.group_id: g.played_on for g in games}
    this_year = {
        g.id: g.group_id
        for g in games
        if g.status == STATUS_CLOSED and g.played_on.year == date.today().year
    }

    players: dict[uuid.UUID, list[GroupPlayer]] = defaultdict(list)
    for member in db.scalars(
        select(GroupMember)
        .where(GroupMember.group_id.in_(group_ids), GroupMember.status == STATUS_ACTIVE)
        .order_by(GroupMember.created_at, GroupMember.id)
    ):
        players[member.group_id].append(GroupPlayer.model_validate(member))

    my_nets: dict[uuid.UUID, list[int]] = defaultdict(list)
    for night, nets in nights.nets(db, this_year).items():
        if user.id in nets:
            my_nets[this_year[night]].append(nets[user.id])

    def latest_first(row) -> tuple[bool, date]:
        group, _ = row
        created = group.created_at.date()
        return group.id in open_nights, max(created, last_played.get(group.id, created))

    return [
        GroupCard(
            **_group_out(group, role).model_dump(),
            players=players[group.id],
            my_net_this_year=sum(my_nets[group.id]) if group.id in my_nets else None,
            open_session_id=open_nights.get(group.id),
        )
        for group, role in sorted(rows, key=latest_first, reverse=True)
    ]


@router.get("/{group_id}", response_model=GroupDetail)
def group_detail(
    group_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupDetail:
    if _membership(db, group_id, user.id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    return _detail(db, db.get(Group, group_id))


@router.patch("/{group_id}", response_model=GroupDetail)
def update_group(
    group_id: uuid.UUID,
    body: GroupUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupDetail:
    _require_host(db, group_id, user.id)
    group = db.get(Group, group_id)
    if body.name is not None:
        group.name = body.name
    if body.currency is not None:
        group.currency = body.currency.upper()
    db.commit()
    db.refresh(group)
    return _detail(db, group)


@router.post("/{group_id}/invite-code", response_model=GroupDetail)
def replace_invite_code(
    group_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupDetail:
    """A fresh code. Links and codes shared before stop working, which is also what
    keeps a removed member from walking back in."""
    _require_host(db, group_id, user.id)
    group = db.get(Group, group_id)
    group.invite_code = _unique_code(db)
    db.commit()
    db.refresh(group)
    return _detail(db, group)


@router.delete(
    "/{group_id}/members/{member_user_id}", status_code=status.HTTP_204_NO_CONTENT
)
def remove_member(
    group_id: uuid.UUID,
    member_user_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    _require_host(db, group_id, user.id)
    if member_user_id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The host can't remove themselves",
        )
    target = _membership(db, group_id, member_user_id, active_only=False)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    target.status = STATUS_REMOVED
    db.commit()


@router.post(
    "/{group_id}/members/guest",
    response_model=GroupMemberOut,
    status_code=status.HTTP_201_CREATED,
)
def add_guest(
    group_id: uuid.UUID,
    body: GuestMemberCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupMemberOut:
    _require_host(db, group_id, user.id)
    ghost = User(
        email=f"guest-{uuid.uuid4().hex}@guests.pokernight.local",
        password_hash="!",  # unusable hash -> a guest can never log in
        display_name=body.display_name,
        is_guest=True,
    )
    db.add(ghost)
    db.flush()
    db.add(
        GroupMember(
            group_id=group_id,
            user_id=ghost.id,
            role=ROLE_MEMBER,
            display_name=body.display_name,
            status=STATUS_ACTIVE,
        )
    )
    db.commit()
    return GroupMemberOut(
        user_id=ghost.id,
        display_name=body.display_name,
        role=ROLE_MEMBER,
        status=STATUS_ACTIVE,
        is_guest=True,
    )
