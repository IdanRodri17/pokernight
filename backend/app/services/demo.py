"""A table with a year of poker behind it, for people who are only looking around.

Every visitor gets a separate copy, and it is deleted after a day. The rows are what the
app itself would have written: results, payments and winners come from the same services.
"""
import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, time, timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.expense import Expense
from app.models.feed_event import FeedEvent
from app.models.game_night import (
    ANSWER_GOING,
    ANSWER_MAYBE,
    ANSWER_OUT,
    GameNight,
    GameNightAnswer,
)
from app.models.group import ROLE_HOST, ROLE_MEMBER, Group, GroupMember
from app.models.hand import TAG_BAD_BEAT, TAG_HERO_CALL, Hand, HandPlayer
from app.models.reaction import Comment, Reaction
from app.models.session import (
    STATUS_CLOSED,
    STATUS_OPEN,
    TYPE_CASH,
    TYPE_TOURNAMENT,
    BuyIn,
    GameSession,
    SessionPlayer,
)
from app.models.settlement import STATUS_PAID, Settlement
from app.models.tournament import BlindStructure
from app.models.user import User
from app.schemas import BlindLevel, DemoLogin
from app.security import hash_password
from app.services import feed
from app.services.account_deletion import delete_with_contents
from app.services.evaluator import HOLDEM, OMAHA, showdown
from app.services.invite_codes import unique_code
from app.services.settle_up import settle
from app.services.street_equity import street_equities

LIFETIME = timedelta(hours=24)
# Accounts deleted at a time, about twenty demos. A visitor is waiting meanwhile, and
# every new demo takes another turn, so they can't pile up.
AT_ONCE = 120

CURRENCY = "USD"
YOU, DANA, OMER, NOA, YOSSI, TAL = NAMES = ("Alex", "Dana", "Omer", "Noa", "יוסי", "Tal")
GUESTS = {TAL}  # plays without an account

# Everybody's buy-ins and what they won or lost, in cents, per night: days ago, where, what.
# Whole weeks ago, so they all fall on the same day of the week.
Results = dict[str, tuple[list[int], int]]
IN, TWICE = [50_00], [50_00, 50_00]
NIGHTS: list[tuple[int, str, str, Results]] = [
    (350, "Dana's place", TYPE_CASH, {
        YOU: (IN, -50_00), DANA: (IN, 85_00), OMER: (TWICE, -60_00), NOA: (IN, 45_00),
        YOSSI: (IN, -20_00),
    }),
    (315, "Omer's place", TYPE_CASH, {
        YOU: (IN, 70_00), DANA: (IN, -50_00), OMER: (IN, 30_00), YOSSI: (TWICE, -65_00),
        TAL: (IN, 15_00),
    }),
    (273, "Alex's kitchen", TYPE_CASH, {
        YOU: (TWICE, -35_00), DANA: (IN, 110_00), OMER: (IN, -50_00), NOA: (IN, 25_00),
        YOSSI: (IN, -50_00),
    }),
    (238, "Alex's kitchen", TYPE_TOURNAMENT, {
        YOU: (IN, 40_00), DANA: (IN, -50_00), OMER: (IN, 10_00), NOA: (IN, 100_00),
        YOSSI: (IN, -50_00), TAL: (IN, -50_00),
    }),
    (196, "Noa's roof", TYPE_CASH, {
        YOU: (IN, 95_50), DANA: (IN, 20_00), OMER: (TWICE, -100_00), NOA: (IN, -30_50),
        TAL: (IN, 15_00),
    }),
    (161, "Dana's place", TYPE_CASH, {
        YOU: (IN, -50_00), DANA: (IN, 60_00), OMER: (IN, 35_00), NOA: (TWICE, -70_00),
        YOSSI: (IN, 25_00),
    }),
    (126, "Noa's roof", TYPE_CASH, {
        YOU: (IN, 25_00), DANA: (IN, -20_00), NOA: (IN, 80_00), YOSSI: (IN, -50_00),
        TAL: (IN, -35_00),
    }),
    (84, "Alex's kitchen", TYPE_CASH, {
        YOU: (IN, -15_00), DANA: (IN, 75_00), OMER: (IN, -50_00), NOA: (IN, -25_00),
        YOSSI: (IN, 60_00), TAL: (IN, -45_00),
    }),
    (49, "Omer's place", TYPE_CASH, {
        YOU: (IN, 40_00), DANA: (IN, 55_00), OMER: (TWICE, -80_00), YOSSI: (IN, -15_00),
    }),
    (14, "Alex's kitchen", TYPE_CASH, {
        YOU: (IN, 120_00), DANA: (IN, 45_00), OMER: (IN, -50_00), NOA: (TWICE, -85_00),
        YOSSI: (IN, 10_00), TAL: (IN, -40_00),
    }),
]  # fmt: skip


def create_demo(db: Session) -> DemoLogin:
    """Stage one visitor with a full table. The caller commits."""
    password = secrets.token_urlsafe(16)
    now = datetime.now(UTC)
    table = _sit_down(db, password, now)
    latest = [table.closed_night(*night) for night in NIGHTS][-1]
    tonight = table.running_night()
    table.plan_next_game()
    table.save_blinds()

    table.say(latest.event, 25, DANA, "Beginner's luck, a whole year of it")
    table.say(latest.event, 31, OMER, "I want a rematch")
    table.react(latest.event, "👏", DANA, NOA)
    table.react(latest.event, "💸", OMER)

    table.hand(
        latest.session,
        latest.session.created_at + timedelta(hours=2),
        {DANA: "7H 6H", YOU: "AC JD"},
        board="JS 8H 5H 2C KD",
        pot=64_00,
        tags=[TAG_HERO_CALL],
        notes="Dana bet everything on the river. I didn't believe a word of it.",
    )
    table.hand(
        latest.session,
        latest.session.created_at + timedelta(hours=3),
        {NOA: "AS KS QH JD", OMER: "9H 9D 8C 7C", TAL: "AD AC 5D 3H"},
        board="9S 10D 4S 2S 6H",
        pot=112_00,
        game=OMAHA,
        notes="A straight for Omer, but Noa had the best flush there is.",
    )
    beat = table.hand(
        tonight,
        now - timedelta(minutes=40),
        {YOU: "KH KD", OMER: "QC QS"},
        board="4S 9D 2C 7H QD",
        pot=100_00,
        tags=[TAG_BAD_BEAT],
        notes="Two cards in the whole deck could beat me.",
    )
    table.say(beat, 3, NOA, "Ouch. I had to look away")
    table.say(beat, 5, YOSSI, "איזה ריבר!")
    table.react(beat, "😭", NOA, DANA)
    table.react(beat, "🤯", YOSSI)
    db.flush()
    return DemoLogin(email=table.host.email, password=password)


def delete_old_demos(db: Session) -> set[uuid.UUID]:
    """Delete demos that had their day, with everything at their tables. Returns the hands
    whose pictures must be deleted; the caller commits.

    Demo accounts can't join other tables, so this never touches anybody's real results."""
    old = db.scalars(
        select(User.id)
        .where(User.is_demo.is_(True), User.created_at < datetime.now(UTC) - LIFETIME)
        .order_by(User.created_at, User.id)
        .limit(AT_ONCE)
        # Two visitors may come at the same moment: each clears away different ones.
        .with_for_update(skip_locked=True)
    ).all()
    tables = select(Group.id).where(Group.created_by.in_(old))
    hands = set(
        db.scalars(select(Hand.id).where(or_(Hand.logged_by.in_(old), Hand.group_id.in_(tables))))
    )
    delete_with_contents(db, User.__table__, old)
    return hands


def _sit_down(db: Session, password: str, now: datetime) -> "_Table":
    """The visitor, who hosts, and the friends. Only the visitor can log in."""
    people = {
        name: User(
            id=uuid.uuid4(),
            # Nobody can own an address at example.com, so it is never a real person's.
            email=f"demo-{uuid.uuid4().hex}@example.com",
            password_hash=hash_password(password) if name == YOU else "!",
            display_name=name,
            currency=CURRENCY,
            is_guest=name in GUESTS,
            is_demo=True,
        )
        for name in NAMES
    }
    db.add_all(people.values())
    db.flush()
    since = now - timedelta(days=NIGHTS[0][0] + 2)
    group = Group(
        name="The Kitchen Table",
        currency=CURRENCY,
        invite_code=unique_code(db),
        created_by=people[YOU].id,
        created_at=since,
    )
    db.add(group)
    db.flush()
    db.add_all(
        GroupMember(
            group_id=group.id,
            user_id=person.id,
            role=ROLE_HOST if name == YOU else ROLE_MEMBER,
            display_name=name,
            created_at=since + timedelta(minutes=minute),
        )
        for minute, (name, person) in enumerate(people.items())
    )
    return _Table(db, group, people, now)


@dataclass(frozen=True)
class _Night:
    session: GameSession
    event: FeedEvent


@dataclass(frozen=True)
class _Table:
    db: Session
    group: Group
    people: dict[str, User]
    now: datetime

    @property
    def host(self) -> User:
        return self.people[YOU]

    def closed_night(self, days_ago: int, place: str, kind: str, results: Results) -> _Night:
        day = self.now.date() - timedelta(days=days_ago)
        start = datetime.combine(day, time(18), tzinfo=UTC)
        end = start + timedelta(hours=5)
        session = self._start(start, place, kind)
        for name, (buy_ins, net) in results.items():
            self._play(session, name, buy_ins, cash_out=sum(buy_ins) + net)
        session.status, session.closed_at = STATUS_CLOSED, end
        event = feed.emit_session_result(
            self.db,
            session,
            [(self.people[name].id, name, net) for name, (_, net) in results.items()],
            sum(sum(buy_ins) for buy_ins, _ in results.values()),
        )
        event.created_at = end
        settle(self.db, session)
        self.db.flush()
        self._pay(session, end, still_open=days_ago == NIGHTS[-1][0])
        return _Night(session, event)

    def running_night(self) -> GameSession:
        session = self._start(self.now - timedelta(hours=2), "Alex's kitchen", TYPE_CASH)
        for name in (YOU, DANA, OMER, NOA, TAL):
            self._play(session, name, TWICE if name == DANA else IN)
        self._play(session, YOSSI, IN, cash_out=35_00)  # had to leave early
        self.db.add(
            Expense(
                session_id=session.id,
                description="Pizza",
                amount=78_00,
                paid_by=self.people[NOA].id,
                created_by=self.people[NOA].id,
            )
        )
        return session

    def plan_next_game(self) -> None:
        in_a_week = self.now.date() + timedelta(days=7)
        night = GameNight(
            id=uuid.uuid4(),
            group_id=self.group.id,
            starts_at=datetime.combine(in_a_week, time(18), tzinfo=UTC),
            location="Dana's place",
            notes="Omer brings the snacks",
            created_by=self.people[DANA].id,
        )
        self.db.add(night)
        self.db.flush()
        answers = {
            YOU: ANSWER_GOING,
            DANA: ANSWER_GOING,
            NOA: ANSWER_GOING,
            OMER: ANSWER_MAYBE,
            YOSSI: ANSWER_OUT,
        }
        self.db.add_all(
            GameNightAnswer(game_night_id=night.id, user_id=self.people[name].id, answer=answer)
            for name, answer in answers.items()
        )

    def save_blinds(self) -> None:
        levels = [
            BlindLevel(small_blind=small, big_blind=2 * small, duration_min=20)
            for small in (25, 50, 75, 100, 150, 200, 300, 400, 600, 800)
        ]
        levels.insert(4, BlindLevel(is_break=True, duration_min=10))
        self.db.add(
            BlindStructure(
                group_id=self.group.id,
                name="Kitchen tournament",
                levels=[level.model_dump() for level in levels],
            )
        )

    def hand(
        self,
        session: GameSession,
        at: datetime,
        cards: dict[str, str],
        *,
        board: str,
        pot: int,
        notes: str,
        game: str = HOLDEM,
        tags: list[str] | None = None,
    ) -> FeedEvent:
        """The visitor logged it, and keeps it with their own hands too."""
        community = board.split()
        holes = [hole.split() for hole in cards.values()]
        seats = showdown(holes, community, game)
        equities = street_equities(community, holes)
        hand = Hand(
            id=uuid.uuid4(),
            group_id=self.group.id,
            session_id=session.id,
            logged_by=self.host.id,
            game_type=game,
            board=community,
            pot=pot,
            tags=tags or [],
            winning_hand=next(seat.description for seat in seats if seat.won),
            notes=notes,
            saved_to_personal=True,
            created_at=at,
        )
        self.db.add(hand)
        self.db.flush()
        self.db.add_all(
            HandPlayer(
                hand_id=hand.id,
                user_id=self.people[name].id,
                name=name,
                hole_cards=holes[i],
                won=seats[i].won,
                hand_description=seats[i].description,
                position=i,
                equity_by_street=equities[i],
            )
            for i, name in enumerate(cards)
        )
        event = feed.emit(
            self.db,
            self.group.id,
            feed.TYPE_HAND_LOGGED,
            {
                "hand_id": str(hand.id),
                "winners": [
                    feed.winner(self.people[name].id, name)
                    for name, seat in zip(cards, seats, strict=True)
                    if seat.won
                ],
                "winning_hand": hand.winning_hand,
                "pot": pot,
            },
        )
        event.created_at = at
        self.db.flush()
        return event

    def say(self, event: FeedEvent, minutes_later: int, name: str, text: str) -> None:
        self.db.add(
            Comment(
                feed_event_id=event.id,
                user_id=self.people[name].id,
                text=text,
                created_at=event.created_at + timedelta(minutes=minutes_later),
            )
        )

    def react(self, event: FeedEvent, emoji: str, *names: str) -> None:
        self.db.add_all(
            Reaction(feed_event_id=event.id, user_id=self.people[name].id, emoji=emoji)
            for name in names
        )

    def _start(self, at: datetime, place: str, kind: str) -> GameSession:
        session = GameSession(
            id=uuid.uuid4(),
            group_id=self.group.id,
            type=kind,
            title="The big tournament" if kind == TYPE_TOURNAMENT else None,
            location=place,
            played_on=at.date(),
            status=STATUS_OPEN,
            created_by=self.host.id,
            created_at=at,
        )
        self.db.add(session)
        self.db.flush()
        return session

    def _play(
        self, session: GameSession, name: str, buy_ins: list[int], cash_out: int | None = None
    ) -> None:
        user_id = self.people[name].id
        seat = timedelta(minutes=NAMES.index(name))  # in the order they sit down
        self.db.add(
            SessionPlayer(
                session_id=session.id,
                user_id=user_id,
                cash_out=cash_out,
                confirmed=cash_out is not None,
                created_at=session.created_at + seat,
            )
        )
        self.db.add_all(
            BuyIn(
                session_id=session.id,
                user_id=user_id,
                amount=amount,
                created_at=session.created_at + seat + hour * timedelta(hours=1),
            )
            for hour, amount in enumerate(buy_ins)
        )

    def _pay(self, session: GameSession, end: datetime, *, still_open: bool) -> None:
        """Everybody paid the next day. In the last night one friend still owes the visitor."""
        payments = self.db.scalars(
            select(Settlement)
            .where(Settlement.session_id == session.id)
            .order_by(Settlement.amount)
        ).all()
        waiting = next(p for p in payments if p.to_user == self.host.id) if still_open else None
        for payment in payments:
            if payment is not waiting:
                payment.status = STATUS_PAID
                payment.paid_at = end + timedelta(hours=14)
