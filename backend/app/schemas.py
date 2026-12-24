"""Pydantic request/response schemas."""
import uuid
from datetime import date, datetime
from typing import Literal, get_args

from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.services.evaluator import HOLE_CARDS


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordResetAvailable(BaseModel):
    available: bool


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str = Field(max_length=200)
    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    display_name: str
    avatar_url: str | None = None
    currency: str = "ILS"
    is_demo: bool = False


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    # Exactly 3 letters (e.g. ILS/USD) — rules out junk and CSV-formula chars.
    currency: str | None = Field(default=None, pattern=r"^[A-Za-z]{3}$")


class TableHandover(BaseModel):
    table: str
    new_host: str | None  # nobody else has an account: the table is deleted too


class AccountDeletionPreview(BaseModel):
    tables: list[TableHandover]


class AccountDeletion(BaseModel):
    password: str = Field(max_length=200)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class DemoLogin(BaseModel):
    """Signs the visitor in to a demo account, through the ordinary login."""

    email: EmailStr
    password: str


# --- Guest winner identifier (P-Guest) ---


class GuestPlayer(BaseModel):
    name: str
    hole_cards: list[str] = []
    hand_description: str | None = None


class GuestWinnerResult(BaseModel):
    players: list[GuestPlayer] = []
    community_cards: list[str] = []
    winner_name: str | None = None
    winning_hand: str | None = None
    tie: bool = False
    photo_quality: dict | None = None
    cards_detected: list[str] = []


class GuestEvaluateRequest(BaseModel):
    player1_cards: list[str]
    community_cards: list[str]
    player2_cards: list[str]


# --- Tournaments (Phase 4) ---


class BlindLevel(BaseModel):
    """One level of a tournament, or a break, which has no blinds. In chips, not money."""

    is_break: bool = False
    small_blind: int = Field(default=0, ge=0, le=100_000_000)
    big_blind: int = Field(default=0, ge=0, le=100_000_000)
    ante: int = Field(default=0, ge=0, le=100_000_000)
    duration_min: int = Field(ge=1, le=240)

    @model_validator(mode="after")
    def check_blinds(self) -> "BlindLevel":
        if self.is_break:
            self.small_blind = self.big_blind = self.ante = 0
        elif not 0 < self.small_blind <= self.big_blind:
            raise ValueError("The big blind can't be smaller than the small blind")
        return self


class BlindStructureIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    levels: list[BlindLevel] = Field(min_length=1, max_length=60)


class BlindStructureOut(BlindStructureIn):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID


class Prize(BaseModel):
    user_id: uuid.UUID
    amount: int = Field(ge=0)  # minor units


class PrizesSet(BaseModel):
    prizes: list[Prize] = Field(min_length=1, max_length=50)


# --- Groups & membership (Phase 1, Step 3) ---


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    # Left out, the group uses its creator's own currency.
    currency: str | None = Field(default=None, pattern=r"^[A-Za-z]{3}$")


class GroupJoin(BaseModel):
    invite_code: str = Field(min_length=1, max_length=16)


class GuestMemberCreate(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)


class GroupUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    currency: str | None = Field(default=None, pattern=r"^[A-Za-z]{3}$")


class GroupOut(BaseModel):
    id: uuid.UUID
    name: str
    invite_code: str
    currency: str
    role: str | None = None  # the caller's role in this group


class GroupPlayer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    display_name: str


class GroupCard(GroupOut):
    """A group on the caller's home screen."""

    players: list[GroupPlayer] = []  # in the order they joined
    my_net_this_year: int | None = None  # None before the first result
    open_session_id: uuid.UUID | None = None  # a night being played right now


class GroupMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    display_name: str
    role: str
    status: str
    is_guest: bool = False


class GroupDetail(BaseModel):
    id: uuid.UUID
    name: str
    invite_code: str
    currency: str
    members: list[GroupMemberOut] = []


class InvitePreview(BaseModel):
    group_id: uuid.UUID
    group_name: str
    host: GroupPlayer | None
    member_count: int


# --- Cash sessions (Phase 1, Step 4). Money is integer minor units. ---


class SessionCreate(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    location: str | None = Field(default=None, max_length=120)
    played_on: date | None = None
    notes: str | None = None


class BuyInCreate(BaseModel):
    amount: int = Field(gt=0)  # minor units (agorot/cents)
    user_id: uuid.UUID | None = None  # host may report for another member


class CashOutSet(BaseModel):
    amount: int = Field(ge=0)  # minor units
    user_id: uuid.UUID | None = None  # host may report for another member


class BuyInOut(BaseModel):
    id: uuid.UUID
    amount: int


class SessionPlayerOut(BaseModel):
    user_id: uuid.UUID
    display_name: str
    is_guest: bool = False
    buy_ins: list[BuyInOut] = []
    buy_in_total: int
    cash_out: int | None = None
    net: int | None = None
    confirmed: bool
    is_me: bool


class SessionSummary(BaseModel):
    id: uuid.UUID
    title: str | None = None
    played_on: date
    status: str
    type: str  # "cash" | "tournament"
    player_count: int
    total_buy_ins: int
    winner_name: str | None = None  # of a closed night that somebody won
    winner_net: int | None = None
    my_net: int | None = None  # None if the caller has no result


class SessionOut(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    group_name: str
    currency: str
    title: str | None = None
    location: str | None = None
    played_on: date
    started_at: datetime
    status: str
    type: str  # "cash" | "tournament"
    is_host: bool = False
    can_rename: bool = False
    players: list[SessionPlayerOut] = []
    members: list[GroupMemberOut] = []  # everyone who could play, in the order they joined
    total_buy_ins: int
    total_cash_outs: int
    balance: int


class SessionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    location: str | None = Field(default=None, max_length=120)
    notes: str | None = None


class SettlementOut(BaseModel):
    id: uuid.UUID
    from_user_id: uuid.UUID
    from_name: str
    to_user_id: uuid.UUID
    to_name: str
    amount: int
    status: str
    paid_at: datetime | None = None


class SettlementUpdate(BaseModel):
    status: Literal["pending", "paid"]


class ExpenseCreate(BaseModel):
    description: str = Field(min_length=1, max_length=80)
    amount: int = Field(gt=0)  # minor units
    paid_by: uuid.UUID | None = None  # the caller by default
    # Everyone who plays that night by default.
    split_between: list[uuid.UUID] | None = Field(default=None, min_length=1, max_length=100)


class ExpenseOut(BaseModel):
    id: uuid.UUID
    description: str
    amount: int
    paid_by: GroupPlayer
    split_between: list[GroupPlayer] | None  # None: everyone who plays
    can_remove: bool


# --- Leaderboard + head-to-head (Phase 1, Step 7). Money is integer minor units. ---


class LeaderboardEntryOut(BaseModel):
    user_id: uuid.UUID
    display_name: str
    is_guest: bool = False
    is_me: bool = False
    net_profit: int  # SUM(net) across the player's closed-session results
    biggest_night: int | None = None  # MAX(net); None if no results yet
    sessions_played: int  # closed sessions where the player reported a cash-out
    wins: int  # results with net > 0
    win_rate: float | None = None  # wins / sessions_played (0..1); None if no results
    total_buy_in_volume: int  # SUM of buy-ins across those results
    most_rebuys: int  # most rebuys (buy-ins beyond the first) in a single night
    current_streak: int  # +N winning run / -N losing run from the latest game


class LeaderboardOut(BaseModel):
    group_id: uuid.UUID
    currency: str
    range: str  # "all" | "year" | "month"
    entries: list[LeaderboardEntryOut] = []


class HeadToHeadPlayer(BaseModel):
    user_id: uuid.UUID
    display_name: str
    is_guest: bool = False


class HeadToHeadOut(BaseModel):
    group_id: uuid.UUID
    currency: str
    range: str
    player_a: HeadToHeadPlayer
    player_b: HeadToHeadPlayer
    a_paid_b: int  # SUM(settlements A -> B)
    b_paid_a: int  # SUM(settlements B -> A)
    net: int  # b_paid_a - a_paid_b, from A's perspective (+ = A is up on B)
    settlement_count: int  # number of settlement rows between the two players


# --- Planned games. Times carry a timezone; only the phone knows its own. ---

NightAnswer = Literal["going", "maybe", "out"]


class GameNightIn(BaseModel):
    starts_at: AwareDatetime
    location: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=500)


class GameNightAnswerSet(BaseModel):
    answer: NightAnswer
    user_id: uuid.UUID | None = None  # the host may answer for another member


class GameNightStart(BaseModel):
    played_on: date  # the evening's date where the game is


class GameNightStarted(BaseModel):
    session_id: uuid.UUID


class GameNightPlayer(BaseModel):
    user_id: uuid.UUID
    display_name: str
    is_guest: bool
    answer: NightAnswer | None


class GameNightOut(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    group_name: str
    starts_at: datetime
    location: str | None
    notes: str | None
    can_edit: bool
    players: list[GameNightPlayer]  # everyone in the group, answered or not


# --- Personal bankroll entries (Phase 1B). Money is integer minor units. ---


def resolve_net(net: int | None, buy_in: int | None, cash_out: int | None) -> int:
    """The §6B rule: an entry is either Quick (net alone) or Detailed (both
    buy_in and cash_out, with net derived). buy_in and cash_out must travel as a
    pair, and when both are present a supplied net must match cash_out - buy_in."""
    if (buy_in is None) != (cash_out is None):
        raise ValueError("Provide both buy_in and cash_out, or neither (use net alone)")
    if buy_in is not None and cash_out is not None:
        computed = cash_out - buy_in
        if net is not None and net != computed:
            raise ValueError("net must equal cash_out - buy_in")
        return computed
    if net is None:
        raise ValueError("Provide net, or both buy_in and cash_out")
    return net


class PersonalEntryCreate(BaseModel):
    played_on: date
    location: str = Field(min_length=1, max_length=120)
    net: int | None = None  # minor units; may be negative (a losing night)
    buy_in: int | None = Field(default=None, ge=0)
    cash_out: int | None = Field(default=None, ge=0)
    game_type: str | None = Field(default=None, max_length=80)
    stakes: str | None = Field(default=None, max_length=40)
    duration_min: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def _resolve_net(self) -> "PersonalEntryCreate":
        self.net = resolve_net(self.net, self.buy_in, self.cash_out)
        return self


class PersonalEntryUpdate(PersonalEntryCreate):
    """Edits are a full replace of the editable fields (the form resubmits all
    of them), so the same validation applies."""


class PersonalEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    played_on: date
    location: str
    game_type: str | None = None
    stakes: str | None = None
    buy_in: int | None = None
    cash_out: int | None = None
    net: int
    duration_min: int | None = None
    notes: str | None = None


# --- My Bankroll aggregation (Phase 1B.2). Money is integer minor units. ---


class BankrollLocation(BaseModel):
    location: str
    net: int
    count: int


class BankrollPoint(BaseModel):
    date: date
    cumulative_net: int


class BankrollTimelineItem(BaseModel):
    date: date
    title: str | None = None
    location: str
    group_id: uuid.UUID | None = None
    net: int
    source: str  # "manual" | "group"
    ref_id: uuid.UUID  # entry id (manual) or session id (group), for navigation


class BankrollOut(BaseModel):
    range: str  # "all" | "year" | "month"
    currency: str = "ILS"  # everything below is in this currency
    currencies: list[str] = []  # the ones the user has results in, their own first
    total_net: int  # lifetime net across both sources
    sessions_count: int
    win_rate: float | None = None
    avg_session: int | None = None
    biggest_win: int | None = None
    biggest_loss: int | None = None
    hours: float | None = None
    hourly_rate: int | None = None
    by_location: list[BankrollLocation] = []
    series: list[BankrollPoint] = []
    timeline: list[BankrollTimelineItem] = []


# --- Year in review ---


class RecapNight(BaseModel):
    date: date
    name: str  # its own name, or where it was
    net: int


class RecapTable(BaseModel):
    group_id: uuid.UUID | None  # None for a place without a group, e.g. a casino
    name: str


class RecapFriend(BaseModel):
    user_id: uuid.UUID
    name: str
    nights: int


class RecapMonth(BaseModel):
    net: int
    games: int


class RecapOut(BaseModel):
    year: int
    years: list[int]  # every year with games, newest first
    currency: str  # every result below is in this currency
    currencies: list[str]  # the ones played in that year, their own first
    games: int
    wins: int
    net: int
    best_run: int  # most winning games in a row
    best_night: RecapNight | None  # None if no game was won
    usual_table: RecapTable | None
    most_nights_with: RecapFriend | None
    hands_logged: int
    months: list[RecapMonth]  # January first


# --- Hand detection (Phase 3, Step 11). Cards are PokerVision codes like "AS". ---


class HandDetectPlayer(BaseModel):
    name: str | None = None
    hole_cards: list[str] = []
    hand_description: str | None = None
    won: bool = False  # the detector's called winner (re-checked after corrections)


class HandPhotoQuality(BaseModel):
    ok: bool = True  # false -> the client should prompt a retake before saving
    reasons: list[str] = []  # e.g. "too few cards", "boxes too small (photo too far)"
    cards_detected: int = 0


class HandDetectResult(BaseModel):
    board: list[str] = []  # community cards
    players: list[HandDetectPlayer] = []
    winning_hand: str | None = None  # the winner's hand, e.g. "Two Pair"
    tie: bool = False
    quality: HandPhotoQuality


# --- Hand winner evaluation (services/evaluator.py) ---

GameType = Literal["holdem", "omaha", "omaha5", "omaha6"]


class HandEvaluateRequest(BaseModel):
    game_type: GameType = "holdem"
    board: list[str] = Field(min_length=3, max_length=5)
    hands: list[list[str]] = Field(min_length=2, max_length=10)


class HandEvaluatePlayer(BaseModel):
    hand_description: str
    won: bool


class HandEvaluateResult(BaseModel):
    winning_hand: str
    tie: bool
    players: list[HandEvaluatePlayer]  # same order as the request's hands


# --- Hand logger persistence (Phase 3, Step 12) ---


class HandPlayerIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    hole_cards: list[str] = []  # empty if the cards were never shown
    won: bool = False
    hand_description: str | None = None  # e.g. "Two Pair"
    user_id: uuid.UUID | None = None  # optionally map to a group member


def _validate_hand_shape(board: list[str], players: list, game_type: GameType) -> None:
    if not 3 <= len(board) <= 5:
        raise ValueError("A board has 3 to 5 cards")
    if not players:
        raise ValueError("Log at least one player")
    most = HOLE_CARDS[game_type]
    if any(len(p.hole_cards) > most for p in players):
        raise ValueError(f"A player has at most {most} cards in this game")


class HandCreate(BaseModel):
    game_type: GameType = "holdem"
    board: list[str] = []  # 3-5 community cards
    players: list[HandPlayerIn] = []
    tags: list[str] = []  # e.g. bad_beat / hero_call / bluff
    pot: int | None = Field(default=None, ge=0)  # minor units
    notes: str | None = Field(default=None, max_length=2000)
    winning_hand: str | None = Field(default=None, max_length=80)
    session_id: uuid.UUID | None = None
    photo_url: str | None = None
    # Also keep a copy in the logger's personal media folder.
    save_to_personal: bool = False

    @model_validator(mode="after")
    def _validate(self) -> "HandCreate":
        _validate_hand_shape(self.board, self.players, self.game_type)
        return self


class PersonalHandCreate(BaseModel):
    """A hand logged straight to the user's personal folder (no group)."""

    game_type: GameType = "holdem"
    board: list[str] = []
    players: list[HandPlayerIn] = []
    tags: list[str] = []
    pot: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=2000)
    winning_hand: str | None = Field(default=None, max_length=80)
    location: str | None = Field(default=None, max_length=120)
    photo_url: str | None = None

    @model_validator(mode="after")
    def _validate(self) -> "PersonalHandCreate":
        _validate_hand_shape(self.board, self.players, self.game_type)
        return self


class HandUpdate(BaseModel):
    """Full replacement of a hand's editable fields (board, players, meta)."""

    game_type: GameType = "holdem"
    board: list[str] = []
    players: list[HandPlayerIn] = []
    tags: list[str] = []
    pot: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=2000)
    winning_hand: str | None = Field(default=None, max_length=80)
    location: str | None = Field(default=None, max_length=120)
    save_to_personal: bool | None = None  # only meaningful for group hands

    @model_validator(mode="after")
    def _validate(self) -> "HandUpdate":
        _validate_hand_shape(self.board, self.players, self.game_type)
        return self


class HandPlayerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID | None = None
    name: str
    hole_cards: list[str] = []
    won: bool
    hand_description: str | None = None
    equity_by_street: dict | None = None


class BadBeatOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    seat: int  # index into the hand's players
    street: str  # "flop" | "turn"
    equity: float  # 0 to 1


class HandOut(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID | None = None  # None for a personal-only hand
    currency: str  # the group's currency (or ILS for personal), for the pot
    session_id: uuid.UUID | None = None
    logged_by: uuid.UUID
    game_type: str = "holdem"
    board: list[str] = []
    pot: int | None = None
    tags: list[str] = []
    notes: str | None = None
    winning_hand: str | None = None
    location: str | None = None
    saved_to_personal: bool = False
    photo_url: str | None = None
    created_at: datetime
    players: list[HandPlayerOut] = []
    bad_beat: BadBeatOut | None = None  # a loser who was far ahead on an earlier street


class HandSummary(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID | None = None  # None for a hand only its player has
    game_type: str = "holdem"
    board: list[str] = []
    pot: int | None = None
    currency: str = "ILS"  # the hand's group currency (or ILS for personal)
    winning_hand: str | None = None
    winner_name: str | None = None
    location: str | None = None
    tags: list[str] = []
    player_count: int
    created_at: datetime


# --- Odds calculator. Chances are 0 to 1. ---


class SeatOddsOut(BaseModel):
    win: float
    tie: float
    equity: float
    outs: int | None  # only for a losing hand on the flop or turn
    made: str | None  # the hand so far, once there is a flop


class OddsOut(BaseModel):
    deals: int
    margin: float  # 0 when exact; otherwise how far off the estimate can be
    seats: list[SeatOddsOut]  # same order as the hands asked about


# --- Feed (Phase 2 foundation) ---


Emoji = Literal["🔥", "👏", "😂", "🤯", "😭", "💸"]
REACTIONS: tuple[str, ...] = get_args(Emoji)  # shown in this order


class ReactionCreate(BaseModel):
    emoji: Emoji


class ReactionOut(BaseModel):
    emoji: str
    count: int
    mine: uuid.UUID | None  # my own reaction, to take it back


class FeedEventOut(BaseModel):
    id: uuid.UUID
    type: str  # "hand_logged" | "session_result" | ...
    payload: dict
    created_at: datetime
    reactions: list[ReactionOut]
    comments: int  # how many


class CommentCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    text: str = Field(min_length=1, max_length=500)


class CommentOut(GroupPlayer):
    """What somebody said, and who."""

    id: uuid.UUID
    text: str
    created_at: datetime
    can_delete: bool
