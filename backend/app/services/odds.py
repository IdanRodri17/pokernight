"""Win chances while cards are still to come.

If few cards are missing, every possible run-out is counted and the answer is
exact. Otherwise it is estimated from random deals, and says how close it is.
"""
import random
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from itertools import combinations
from math import comb, sqrt

from app.services.evaluator import (
    HOLDEM,
    HOLE_CARDS,
    OMAHA,
    OMAHA5,
    OMAHA6,
    describe,
    hand_rank,
    parse_table,
)

BOARD_SIZE = 5
STREETS = {"flop": 3, "turn": 4}

# The most hand lookups spent on one answer: a fraction of a second of work.
MAX_LOOKUPS = 60_000
LOOKUPS_PER_HAND = {HOLDEM: 1, OMAHA: 1, OMAHA5: 3, OMAHA6: 3}


@dataclass(frozen=True)
class SeatOdds:
    win: float  # chance of winning the whole pot
    tie: float  # chance of splitting it
    equity: float  # average share of the pot
    outs: int | None = None  # next cards that take a losing hand to the front
    made: str | None = None  # what the hand is right now, e.g. "Two Pair"


@dataclass(frozen=True)
class Odds:
    deals: int  # how many run-outs were counted
    margin: float  # every chance is within this, 19 times in 20; 0 means exact
    seats: list[SeatOdds]


def calculate(
    hands: Sequence[Sequence[str]],
    board: Sequence[str],
    game: str,
    rng: random.Random | None = None,
) -> Odds:
    """Odds for each hand, in order. An empty hand means unknown cards."""
    known = [hand for hand in hands if hand]
    parsed, community = parse_table(known, board, game)
    remaining = iter(parsed)
    holes = [next(remaining) if hand else None for hand in hands]

    seen = {card for hole in parsed for card in hole} | set(community)
    deck = [card for card in range(52) if card not in seen]
    unknown = len(hands) - len(known)
    to_come = BOARD_SIZE - len(community)
    if to_come + unknown * HOLE_CARDS[game] > len(deck):
        raise ValueError("There aren't enough cards in the deck for that many players")

    affordable = MAX_LOOKUPS // (len(hands) * LOOKUPS_PER_HAND[game])
    exact = unknown == 0 and comb(len(deck), to_come) <= affordable

    wins, ties, shares = [0] * len(hands), [0] * len(hands), [0.0] * len(hands)
    deals = 0
    run_outs = (
        ((holes, extra) for extra in combinations(deck, to_come))
        if exact
        else _random_deals(holes, deck, to_come, HOLE_CARDS[game], affordable, rng or random)
    )
    for dealt, extra in run_outs:
        deals += 1
        final = (*community, *extra)
        ranks = [hand_rank(hole, final, game) for hole in dealt]
        best = min(ranks)
        winners = [seat for seat, rank in enumerate(ranks) if rank == best]
        for seat in winners:
            shares[seat] += 1 / len(winners)
        if len(winners) == 1:
            wins[winners[0]] += 1
        else:
            for seat in winners:
                ties[seat] += 1

    outs = _outs(holes, community, deck, game) if unknown == 0 else [None] * len(hands)
    return Odds(
        deals=deals,
        margin=0 if exact else 0.98 / sqrt(deals),  # 1.96 standard errors at 50%
        seats=[
            SeatOdds(
                win=wins[i] / deals,
                tie=ties[i] / deals,
                equity=shares[i] / deals,
                outs=outs[i],
                made=(
                    describe(hand_rank(hole, community, game))
                    if hole and len(community) >= 3
                    else None
                ),
            )
            for i, hole in enumerate(holes)
        ],
    )


def _random_deals(
    holes: list, deck: list[int], to_come: int, hand_size: int, count: int, rng: random.Random
) -> Iterator[tuple[list, list[int]]]:
    """Complete the table at random: the rest of the board, then the unknown hands."""
    hidden = [seat for seat, hole in enumerate(holes) if hole is None]
    for _ in range(count):
        cards = rng.sample(deck, to_come + hand_size * len(hidden))
        dealt = list(holes)
        for n, seat in enumerate(hidden):
            start = to_come + n * hand_size
            dealt[seat] = cards[start : start + hand_size]
        yield dealt, cards[:to_come]


def _outs(
    holes: list[list[int]], community: list[int], deck: list[int], game: str
) -> list[int | None]:
    """How many next cards put each losing hand in front, or level with the best."""
    if len(community) not in STREETS.values():
        return [None] * len(holes)
    now = [hand_rank(hole, community, game) for hole in holes]
    counts = [0] * len(holes)
    for card in deck:
        ranks = [hand_rank(hole, [*community, card], game) for hole in holes]
        for seat, rank in enumerate(ranks):
            counts[seat] += rank == min(ranks)
    return [None if rank == min(now) else count for rank, count in zip(now, counts, strict=True)]
