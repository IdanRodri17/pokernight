"""Who pays whom after a night: poker results and shared expenses in one set of payments.

The two are only combined here. Everything that measures poker (leaderboard, bankroll,
head-to-head) reads poker results alone, so buying the pizza never makes you a winner.
"""
import uuid
from collections import defaultdict

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.expense import Expense
from app.models.session import BuyIn, GameSession, SessionPlayer
from app.models.settlement import Settlement
from app.services.settlement import simplify_debts

Payment = tuple[uuid.UUID, uuid.UUID, int]  # from, to, amount


def split_evenly(amount: int, people: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    """Each person's share. What doesn't divide goes to the first few, one unit each,
    so the shares always add up to the amount."""
    each, left_over = divmod(amount, len(people))
    return {person: each + (1 if i < left_over else 0) for i, person in enumerate(people)}


def poker_nets(db: Session, session_id: uuid.UUID) -> dict[uuid.UUID, int]:
    """Cash-out minus buy-ins. Someone who was never cashed out has no result."""
    bought: dict[uuid.UUID, int] = defaultdict(int)
    for buy_in in db.scalars(select(BuyIn).where(BuyIn.session_id == session_id)):
        bought[buy_in.user_id] += buy_in.amount
    return {
        player.user_id: player.cash_out - bought[player.user_id]
        for player in _players(db, session_id)
        if player.cash_out is not None
    }


def settle(db: Session, session: GameSession) -> None:
    """Write the payments for this night, replacing any worked out before."""
    # Saves what the caller changed. It also locks the session row, so an expense that
    # someone adds while the host is closing lands either before this or after it.
    db.flush()
    nets: dict[uuid.UUID, int] = defaultdict(int, poker_nets(db, session.id))
    playing = [player.user_id for player in _players(db, session.id)]
    for expense in db.scalars(select(Expense).where(Expense.session_id == session.id)):
        people = [uuid.UUID(p) for p in expense.split_between or []] or playing
        if not people:
            continue
        nets[expense.paid_by] += expense.amount
        for person, share in split_evenly(expense.amount, people).items():
            nets[person] -= share

    db.execute(delete(Settlement).where(Settlement.session_id == session.id))
    db.add_all(
        Settlement(session_id=session.id, from_user=payer, to_user=payee, amount=amount)
        for payer, payee, amount in simplify_debts(list(nets.items()))
    )


def poker_payments(db: Session, session_ids: list[uuid.UUID]) -> list[Payment]:
    """The payments of these nights for the poker alone. Where expenses were mixed in,
    they are worked out again without them."""
    mixed = set(
        db.scalars(select(Expense.session_id).where(Expense.session_id.in_(session_ids)))
    )
    payments = [
        (s.from_user, s.to_user, s.amount)
        for s in db.scalars(
            select(Settlement).where(Settlement.session_id.in_(set(session_ids) - mixed))
        )
    ]
    for session_id in mixed:
        payments += simplify_debts(list(poker_nets(db, session_id).items()))
    return payments


def _players(db: Session, session_id: uuid.UUID) -> list[SessionPlayer]:
    return db.scalars(
        select(SessionPlayer)
        .where(SessionPlayer.session_id == session_id)
        .order_by(SessionPlayer.created_at, SessionPlayer.id)
    ).all()
