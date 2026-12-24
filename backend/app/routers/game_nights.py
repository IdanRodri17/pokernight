"""Planning the next game: when, where, and who is in."""
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.game_night import ANSWER_GOING, GameNight, GameNightAnswer
from app.models.group import ROLE_HOST, STATUS_ACTIVE, Group, GroupMember
from app.models.session import STATUS_OPEN, TYPE_CASH, GameSession
from app.models.user import User
from app.schemas import (
    GameNightAnswerSet,
    GameNightIn,
    GameNightOut,
    GameNightPlayer,
    GameNightStart,
    GameNightStarted,
)

router = APIRouter(tags=["game nights"])

# A night nobody started in the app stays listed until the next morning.
STILL_LISTED = timedelta(hours=12)


def _member(db: Session, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
            GroupMember.status == STATUS_ACTIVE,
        )
    )


def _group_member(db: Session, group_id: uuid.UUID, user: User) -> GroupMember:
    member = _member(db, group_id, user.id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    return member


def _night(
    db: Session, night_id: uuid.UUID, user: User, *, change: bool = False
) -> tuple[GameNight, GroupMember]:
    """The night, if the caller is in its group. `change` locks it, so that two phones
    can't both start it or both add the same answer."""
    query = select(GameNight).where(GameNight.id == night_id)
    night = db.scalar(query.with_for_update() if change else query)
    member = night and _member(db, night.group_id, user.id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Game not found")
    return night, member


def _can_edit(night: GameNight, member: GroupMember) -> bool:
    return member.role == ROLE_HOST or night.created_by == member.user_id


def _editable_night(db: Session, night_id: uuid.UUID, user: User) -> tuple[GameNight, GroupMember]:
    night, member = _night(db, night_id, user, change=True)
    if not _can_edit(night, member):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the host or whoever planned it can change this game",
        )
    if night.session_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="This game has already started"
        )
    return night, member


def _out(db: Session, night: GameNight, member: GroupMember) -> GameNightOut:
    answers = dict(
        db.execute(
            select(GameNightAnswer.user_id, GameNightAnswer.answer).where(
                GameNightAnswer.game_night_id == night.id
            )
        ).all()
    )
    members = db.execute(
        select(GroupMember.user_id, GroupMember.display_name, User.is_guest)
        .join(User, User.id == GroupMember.user_id)
        .where(GroupMember.group_id == night.group_id, GroupMember.status == STATUS_ACTIVE)
        .order_by(GroupMember.created_at, GroupMember.display_name)
    ).all()
    return GameNightOut(
        id=night.id,
        group_id=night.group_id,
        group_name=db.scalar(select(Group.name).where(Group.id == night.group_id)),
        starts_at=night.starts_at,
        location=night.location,
        notes=night.notes,
        can_edit=_can_edit(night, member),
        players=[
            GameNightPlayer(
                user_id=user_id, display_name=name, is_guest=is_guest, answer=answers.get(user_id)
            )
            for user_id, name, is_guest in members
        ],
    )


def _fill(night: GameNight, body: GameNightIn) -> None:
    # The place may still change once the hour has passed, but not to a time that has.
    if body.starts_at != night.starts_at and body.starts_at <= datetime.now(UTC):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Pick a time in the future"
        )
    night.starts_at = body.starts_at
    night.location = body.location
    night.notes = body.notes


@router.get("/groups/{group_id}/game-nights", response_model=list[GameNightOut])
def list_game_nights(
    group_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[GameNightOut]:
    """What is still to come, the next game first."""
    member = _group_member(db, group_id, user)
    nights = db.scalars(
        select(GameNight)
        .where(
            GameNight.group_id == group_id,
            GameNight.session_id.is_(None),
            GameNight.starts_at > datetime.now(UTC) - STILL_LISTED,
        )
        .order_by(GameNight.starts_at)
    ).all()
    return [_out(db, night, member) for night in nights]


@router.post(
    "/groups/{group_id}/game-nights",
    response_model=GameNightOut,
    status_code=status.HTTP_201_CREATED,
)
def plan_game_night(
    group_id: uuid.UUID,
    body: GameNightIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GameNightOut:
    member = _group_member(db, group_id, user)
    night = GameNight(group_id=group_id, created_by=user.id)
    _fill(night, body)
    db.add(night)
    db.flush()
    # Whoever plans a game is playing in it.
    db.add(GameNightAnswer(game_night_id=night.id, user_id=user.id, answer=ANSWER_GOING))
    db.commit()
    return _out(db, night, member)


@router.get("/game-nights/{night_id}", response_model=GameNightOut)
def get_game_night(
    night_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GameNightOut:
    night, member = _night(db, night_id, user)
    return _out(db, night, member)


@router.put("/game-nights/{night_id}", response_model=GameNightOut)
def update_game_night(
    night_id: uuid.UUID,
    body: GameNightIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GameNightOut:
    night, member = _editable_night(db, night_id, user)
    _fill(night, body)
    db.commit()
    return _out(db, night, member)


@router.delete("/game-nights/{night_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_game_night(
    night_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    night, _ = _editable_night(db, night_id, user)
    db.execute(delete(GameNightAnswer).where(GameNightAnswer.game_night_id == night.id))
    db.delete(night)
    db.commit()


@router.put("/game-nights/{night_id}/answer", response_model=GameNightOut)
def answer_game_night(
    night_id: uuid.UUID,
    body: GameNightAnswerSet,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GameNightOut:
    """Your own answer, or as the host someone else's: guests have no phone in this."""
    night, member = _night(db, night_id, user, change=True)
    player_id = body.user_id or user.id
    if player_id != user.id:
        if member.role != ROLE_HOST:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the host can answer for another player",
            )
        if _member(db, night.group_id, player_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="That player isn't in this group"
            )
    answer = db.scalar(
        select(GameNightAnswer).where(
            GameNightAnswer.game_night_id == night.id, GameNightAnswer.user_id == player_id
        )
    )
    if answer is None:
        answer = GameNightAnswer(game_night_id=night.id, user_id=player_id)
        db.add(answer)
    answer.answer = body.answer
    db.commit()
    return _out(db, night, member)


@router.post("/game-nights/{night_id}/start", response_model=GameNightStarted)
def start_game_night(
    night_id: uuid.UUID,
    body: GameNightStart,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GameNightStarted:
    """Turn the plan into a session. The second phone to try gets the same session."""
    night, _ = _night(db, night_id, user, change=True)
    if night.session_id is None:
        session = GameSession(
            group_id=night.group_id,
            type=TYPE_CASH,
            location=night.location,
            played_on=body.played_on,
            status=STATUS_OPEN,
            created_by=user.id,
            notes=night.notes,
        )
        db.add(session)
        db.flush()
        night.session_id = session.id
        db.commit()
    return GameNightStarted(session_id=night.session_id)
