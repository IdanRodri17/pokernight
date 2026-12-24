"""The bad beat meter: how likely each player was to win a saved hand, street by street."""
from collections.abc import Sequence
from dataclasses import dataclass

from app.services.evaluator import GAME_BY_HOLE_CARDS
from app.services.odds import STREETS, calculate


def street_equities(
    board: Sequence[str], hands: Sequence[Sequence[str]]
) -> list[dict[str, float] | None]:
    """Each hand's share of the pot on the flop and turn, for a finished hand.

    None when it can't be known: a single player, a hand that was never shown,
    or cards that don't add up. The game is read from the number of hole cards.
    """
    nothing = [None] * len(hands)
    sizes = {len(hand) for hand in hands}
    streets = [(name, size) for name, size in STREETS.items() if size < len(board)]
    if len(hands) < 2 or len(sizes) != 1 or not streets:
        return nothing
    game = GAME_BY_HOLE_CARDS.get(sizes.pop())
    if game is None:
        return nothing
    try:
        by_street = {name: calculate(hands, board[:size], game).seats for name, size in streets}
    except ValueError:
        return nothing
    return [
        {name: round(seats[i].equity, 4) for name, seats in by_street.items()}
        for i in range(len(hands))
    ]


# A loser who was at least this likely to win has a story to tell.
BAD_BEAT = 0.75


@dataclass(frozen=True)
class BadBeat:
    seat: int  # index into the hand's players
    street: str  # "flop" or "turn"
    equity: float

    def __str__(self) -> str:
        chance = f"{self.equity:.0%}"  # never "100%": the hand was lost
        return f"was {'>99%' if chance == '100%' else chance} to win on the {self.street}"


def bad_beat(players: Sequence) -> BadBeat | None:
    """The loser who was furthest ahead, if anyone was far enough ahead to complain.

    Takes saved hand players: anything with `won` and `equity_by_street`.
    """
    if not any(p.won for p in players):
        return None
    beats = [
        BadBeat(seat, street, equity)
        for seat, p in enumerate(players)
        if not p.won
        for street, equity in (p.equity_by_street or {}).items()
        if equity >= BAD_BEAT
    ]
    return max(beats, key=lambda beat: beat.equity, default=None)
