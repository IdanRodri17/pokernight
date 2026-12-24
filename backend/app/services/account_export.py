"""Everything PokerNight knows about one person, as a file they can keep."""
import uuid
from collections import defaultdict
from datetime import UTC, datetime

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.group import STATUS_ACTIVE, Group, GroupMember
from app.models.hand import Hand, HandPlayer
from app.models.personal_entry import PersonalEntry
from app.models.session import BuyIn, GameSession, SessionPlayer
from app.models.settlement import STATUS_PAID, Settlement
from app.models.user import User


def _money(minor: int | None) -> str | None:
    """12550 -> "125.50": people read this file, so no agorot or cents."""
    return None if minor is None else f"{minor / 100:.2f}"


def export_account(db: Session, user: User) -> dict:
    return {
        "exported_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "you": {
            "name": user.display_name,
            "email": user.email,
            "currency": user.currency,
            "member_since": user.created_at.date().isoformat(),
        },
        "tables": _tables(db, user),
        "nights": _nights(db, user),
        "payments": _payments(db, user),
        "your_own_games": _own_games(db, user),
        "hands": _hands(db, user),
    }


def _tables(db: Session, user: User) -> list[dict]:
    rows = db.execute(
        select(GroupMember, Group)
        .join(Group, Group.id == GroupMember.group_id)
        .where(GroupMember.user_id == user.id)
        .order_by(GroupMember.created_at, GroupMember.id)
    )
    return [
        {
            "table": table.name,
            "currency": table.currency,
            "role": member.role,
            "your_name_there": member.display_name,
            "joined": member.created_at.date().isoformat(),
            "still_there": member.status == STATUS_ACTIVE,
        }
        for member, table in rows
    ]


def _nights(db: Session, user: User) -> list[dict]:
    buy_ins: dict[uuid.UUID, list[int]] = defaultdict(list)
    for buy_in in db.scalars(
        select(BuyIn).where(BuyIn.user_id == user.id).order_by(BuyIn.created_at, BuyIn.id)
    ):
        buy_ins[buy_in.session_id].append(buy_in.amount)
    rows = db.execute(
        select(SessionPlayer, GameSession, Group)
        .join(GameSession, GameSession.id == SessionPlayer.session_id)
        .join(Group, Group.id == GameSession.group_id)
        .where(SessionPlayer.user_id == user.id)
        .order_by(GameSession.played_on, GameSession.id)
    )
    return [
        {
            "date": night.played_on.isoformat(),
            "table": table.name,
            "title": night.title,
            "location": night.location,
            "currency": table.currency,
            "status": night.status,
            "buy_ins": [_money(amount) for amount in buy_ins[night.id]],
            "cash_out": _money(player.cash_out),
            "result": None
            if player.cash_out is None
            else _money(player.cash_out - sum(buy_ins[night.id])),
        }
        for player, night, table in rows
    ]


def _payments(db: Session, user: User) -> list[dict]:
    rows = db.execute(
        select(Settlement, GameSession, Group)
        .join(GameSession, GameSession.id == Settlement.session_id)
        .join(Group, Group.id == GameSession.group_id)
        .where(or_(Settlement.from_user == user.id, Settlement.to_user == user.id))
        .order_by(GameSession.played_on, Settlement.id)
    ).all()
    names = {
        (m.group_id, m.user_id): m.display_name
        for m in db.scalars(
            select(GroupMember).where(GroupMember.group_id.in_({t.id for _, _, t in rows}))
        )
    }
    return [
        {
            "date": night.played_on.isoformat(),
            "table": table.name,
            "from": names[table.id, payment.from_user],
            "to": names[table.id, payment.to_user],
            "amount": _money(payment.amount),
            "currency": table.currency,
            "paid": payment.status == STATUS_PAID,
        }
        for payment, night, table in rows
    ]


def _own_games(db: Session, user: User) -> list[dict]:
    games = db.scalars(
        select(PersonalEntry)
        .where(PersonalEntry.user_id == user.id)
        .order_by(PersonalEntry.played_on, PersonalEntry.id)
    )
    return [
        {
            "date": game.played_on.isoformat(),
            "location": game.location,
            "game_type": game.game_type,
            "stakes": game.stakes,
            "buy_in": _money(game.buy_in),
            "cash_out": _money(game.cash_out),
            "result": _money(game.net),
            "minutes": game.duration_min,
            "notes": game.notes,
        }
        for game in games
    ]


def _hands(db: Session, user: User) -> list[dict]:
    """The hands they saved, and the ones where somebody else wrote down their cards."""
    with_me = select(HandPlayer.hand_id).where(HandPlayer.user_id == user.id)
    rows = db.execute(
        select(Hand, Group)
        .outerjoin(Group, Group.id == Hand.group_id)
        .where(or_(Hand.logged_by == user.id, Hand.id.in_(with_me)))
        .order_by(Hand.created_at, Hand.id)
    ).all()
    players: dict[uuid.UUID, list[HandPlayer]] = defaultdict(list)
    for player in db.scalars(
        select(HandPlayer)
        .where(HandPlayer.hand_id.in_([hand.id for hand, _ in rows]))
        .order_by(HandPlayer.position)
    ):
        players[player.hand_id].append(player)
    return [
        {
            "date": hand.created_at.date().isoformat(),
            "table": table.name if table else None,
            "location": hand.location,
            "board": hand.board,
            "players": [
                {
                    "name": player.name,
                    "cards": player.hole_cards,
                    "hand": player.hand_description,
                    "won": player.won,
                }
                for player in players[hand.id]
            ],
            "pot": _money(hand.pot),
            "tags": hand.tags,
            "notes": hand.notes,
        }
        for hand, table in rows
    ]
