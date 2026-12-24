"""Group activity feed: results and logged hands, with reactions and comments.

Events are created by the app, never written by hand (see app/services/feed.py).
Everything here is for members only; everyone else gets 404, never 403.
"""
import uuid
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.feed_event import FeedEvent
from app.models.group import ROLE_HOST, STATUS_ACTIVE, GroupMember
from app.models.reaction import Comment, Reaction
from app.models.user import User
from app.schemas import (
    REACTIONS,
    CommentCreate,
    CommentOut,
    FeedEventOut,
    ReactionCreate,
    ReactionOut,
)

router = APIRouter(tags=["feed"])


def _member(db: Session, group_id: uuid.UUID, user: User) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user.id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


def _event(
    db: Session, event_id: uuid.UUID, user: User, *, lock: bool = False
) -> tuple[FeedEvent, GroupMember]:
    query = select(FeedEvent).where(FeedEvent.id == event_id)
    event = db.scalar(query.with_for_update() if lock else query)
    member = event and _member(db, event.group_id, user)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return event, member


def _out(db: Session, events: list[FeedEvent], user: User) -> list[FeedEventOut]:
    """The events with their reactions and comment counts, in two queries for all."""
    ids = [event.id for event in events]
    counts: Counter[tuple[uuid.UUID, str]] = Counter()
    mine: dict[tuple[uuid.UUID, str], uuid.UUID] = {}
    for reaction in db.scalars(select(Reaction).where(Reaction.feed_event_id.in_(ids))):
        key = (reaction.feed_event_id, reaction.emoji)
        counts[key] += 1
        if reaction.user_id == user.id:
            mine[key] = reaction.id
    comments = dict(
        db.execute(
            select(Comment.feed_event_id, func.count())
            .where(Comment.feed_event_id.in_(ids))
            .group_by(Comment.feed_event_id)
        ).all()
    )
    return [
        FeedEventOut(
            id=event.id,
            type=event.type,
            payload=event.payload,
            created_at=event.created_at,
            reactions=[
                ReactionOut(
                    emoji=emoji, count=counts[event.id, emoji], mine=mine.get((event.id, emoji))
                )
                for emoji in REACTIONS
                if counts[event.id, emoji]
            ],
            comments=comments.get(event.id, 0),
        )
        for event in events
    ]


@router.get("/groups/{group_id}/feed", response_model=list[FeedEventOut])
def group_feed(
    group_id: uuid.UUID,
    cursor: uuid.UUID | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FeedEventOut]:
    """Newest first. For the next page, pass the id of the last event as `cursor`."""
    if _member(db, group_id, user) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    query = select(FeedEvent).where(FeedEvent.group_id == group_id)
    if cursor is not None:
        # The id breaks ties, so events of the same moment are neither skipped nor repeated.
        last = select(FeedEvent.created_at).where(FeedEvent.id == cursor).scalar_subquery()
        query = query.where(
            or_(
                FeedEvent.created_at < last,
                and_(FeedEvent.created_at == last, FeedEvent.id < cursor),
            )
        )
    events = db.scalars(
        query.order_by(FeedEvent.created_at.desc(), FeedEvent.id.desc()).limit(limit)
    ).all()
    return _out(db, events, user)


@router.post("/feed/{event_id}/reactions", response_model=FeedEventOut)
def react(
    event_id: uuid.UUID,
    body: ReactionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedEventOut:
    """One of each emoji per person; the same one again changes nothing."""
    event, _ = _event(db, event_id, user, lock=True)  # so a double tap can't add two
    mine = select(Reaction.id).where(
        Reaction.feed_event_id == event.id,
        Reaction.user_id == user.id,
        Reaction.emoji == body.emoji,
    )
    if db.scalar(mine) is None:
        db.add(Reaction(feed_event_id=event.id, user_id=user.id, emoji=body.emoji))
        db.commit()
    return _out(db, [event], user)[0]


@router.delete("/feed/{event_id}/reactions/{reaction_id}", response_model=FeedEventOut)
def unreact(
    event_id: uuid.UUID,
    reaction_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedEventOut:
    event, _ = _event(db, event_id, user)
    reaction = db.get(Reaction, reaction_id)
    if reaction is None or reaction.feed_event_id != event.id or reaction.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    db.delete(reaction)
    db.commit()
    return _out(db, [event], user)[0]


@router.get("/feed/{event_id}/comments", response_model=list[CommentOut])
def list_comments(
    event_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CommentOut]:
    event, member = _event(db, event_id, user)
    rows = db.execute(
        select(Comment, GroupMember.display_name)
        .join(
            GroupMember,
            and_(
                GroupMember.user_id == Comment.user_id, GroupMember.group_id == event.group_id
            ),
        )
        .where(Comment.feed_event_id == event.id)
        .order_by(Comment.created_at, Comment.id)
    )
    return [_comment_out(comment, name, member) for comment, name in rows]


def _comment_out(comment: Comment, name: str, member: GroupMember) -> CommentOut:
    return CommentOut(
        id=comment.id,
        user_id=comment.user_id,
        display_name=name,
        text=comment.text,
        created_at=comment.created_at,
        can_delete=member.role == ROLE_HOST or comment.user_id == member.user_id,
    )


@router.post(
    "/feed/{event_id}/comments",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
def add_comment(
    event_id: uuid.UUID,
    body: CommentCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommentOut:
    event, member = _event(db, event_id, user)
    comment = Comment(feed_event_id=event.id, user_id=user.id, text=body.text)
    db.add(comment)
    db.commit()
    return _comment_out(comment, member.display_name, member)


@router.delete(
    "/feed/{event_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT
)
def delete_comment(
    event_id: uuid.UUID,
    comment_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Your own comment, or as the host anyone's."""
    event, member = _event(db, event_id, user)
    comment = db.get(Comment, comment_id)
    if comment is None or comment.feed_event_id != event.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    if member.role != ROLE_HOST and comment.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the host can delete someone else's comment",
        )
    db.delete(comment)
    db.commit()
