"""Forgetting a person, without taking the history of their friends with them."""
import re
import uuid
from collections.abc import Collection

from sqlalchemy import Table, delete, select
from sqlalchemy.orm import Session

from app.database import Base
from app.models.feed_event import FeedEvent
from app.models.group import (
    ROLE_HOST,
    ROLE_MEMBER,
    STATUS_ACTIVE,
    STATUS_REMOVED,
    Group,
    GroupMember,
)
from app.models.hand import Hand, HandPlayer
from app.models.session import GameSession, SessionPlayer
from app.models.user import User

DELETED_PLAYER = "Deleted player"

# Rows about one person that stay, because the results of the others are built on them.
SHARED = {"group_members", "session_players", "buy_ins", "hand_players"}


def handovers(db: Session, user: User) -> list[tuple[Group, GroupMember | None]]:
    """The tables this person hosts, and who takes over: whoever has been there longest
    and can log in. With nobody (None), no one could ever open the table again."""
    hosted = db.scalars(
        select(Group)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .where(GroupMember.user_id == user.id, GroupMember.role == ROLE_HOST)
        .order_by(Group.created_at, Group.id)
    ).all()
    others = (
        select(GroupMember)
        .join(User, User.id == GroupMember.user_id)
        .where(
            GroupMember.user_id != user.id,
            GroupMember.status == STATUS_ACTIVE,
            User.is_guest.is_(False),
        )
        .order_by(GroupMember.created_at, GroupMember.id)
        .limit(1)
    )
    return [(table, db.scalar(others.where(GroupMember.group_id == table.id))) for table in hosted]


def delete_account(db: Session, user: User) -> set[uuid.UUID]:
    """Delete what is only theirs, and take their name off everything they share with
    others. Returns the hands whose pictures must be deleted; the caller commits."""
    abandoned = []
    for table, next_host in handovers(db, user):
        if next_host is None:
            abandoned.append(table.id)
        else:
            next_host.role = ROLE_HOST

    private = set(
        db.scalars(select(Hand.id).where(Hand.logged_by == user.id, Hand.group_id.is_(None)))
    )
    at_abandoned = set(db.scalars(select(Hand.id).where(Hand.group_id.in_(abandoned))))
    _delete_with_contents(db, Group.__table__, abandoned)
    _delete_with_contents(db, Hand.__table__, private)
    # Everything else with their id on it goes, also from tables that are added later.
    for table in Base.metadata.sorted_tables:
        if "user_id" in table.c and table.name not in SHARED:
            theirs = db.scalars(select(table.c.id).where(table.c.user_id == user.id)).all()
            _delete_with_contents(db, table, theirs)
    renamed = _take_name_off(db, user)

    # What is left is a guest: a name without an email or a password, so nobody can log
    # in, and the same email can sign up again.
    user.email = f"deleted-{user.id.hex}@guests.pokernight.local"
    user.password_hash = "!"
    user.display_name = DELETED_PLAYER
    user.avatar_url = None
    user.is_guest = True
    return private | at_abandoned | renamed


def _delete_with_contents(db: Session, table: Table, ids: Collection[uuid.UUID]) -> None:
    """Delete rows, and first everything that refers to them. It follows the foreign keys,
    so tables that are added later are covered too."""
    if not ids:
        return
    for other in Base.metadata.sorted_tables:
        for key in other.foreign_keys:
            if key.column.table is table:
                contents = db.scalars(select(other.c.id).where(key.parent.in_(ids))).all()
                _delete_with_contents(db, other, contents)
    db.execute(delete(table).where(table.c.id.in_(ids)))


def _take_name_off(db: Session, user: User) -> set[uuid.UUID]:
    """Returns the hands where the name was."""
    memberships = db.scalars(select(GroupMember).where(GroupMember.user_id == user.id)).all()
    seats = db.scalars(select(HandPlayer).where(HandPlayer.user_id == user.id)).all()
    nights = db.scalars(
        select(SessionPlayer.session_id).where(SessionPlayer.user_id == user.id)
    ).all()
    tables = [m.group_id for m in memberships]
    # Every table and every hand keeps its own copy of the name.
    names = {user.display_name, *(m.display_name for m in memberships), *(s.name for s in seats)}

    # The feed remembers names too: "Dana won with a flush".
    theirs = {str(night) for night in nights} | {str(seat.hand_id) for seat in seats}
    for event in db.scalars(select(FeedEvent).where(FeedEvent.group_id.in_(tables))):
        about = {event.payload.get("hand_id"), event.payload.get("session_id")}
        if about & theirs:
            event.payload = _renamed(event.payload, names, str(user.id))

    # And so does a night that was closed although the money didn't add up.
    by_whom = re.compile(r"(?<=\[Closed with override) by .*?(?= \(off by)")
    for night in db.scalars(
        select(GameSession).where(
            GameSession.group_id.in_(tables), GameSession.notes.contains("[Closed with override by")
        )
    ):
        night.notes = by_whom.sub("", night.notes)

    for membership in memberships:
        membership.display_name = DELETED_PLAYER
        membership.role = ROLE_MEMBER
        membership.status = STATUS_REMOVED
    for seat in seats:
        seat.name = DELETED_PLAYER
    return {seat.hand_id for seat in seats}


def _renamed(value: object, names: set[str], user_id: str) -> object:
    if isinstance(value, dict):
        # Where it says whose name it is, somebody else with the same name keeps it.
        if value.get("user_id", user_id) != user_id:
            return value
        return {key: _renamed(item, names, user_id) for key, item in value.items()}
    if isinstance(value, list):
        return [_renamed(item, names, user_id) for item in value]
    return DELETED_PLAYER if isinstance(value, str) and value in names else value
