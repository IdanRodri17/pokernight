"""Who wins a showdown? Hold'em and Omaha, for any number of players.

The phevaluator library ranks five cards (1 is a royal flush, higher is worse).
This module adds the rules around it: Hold'em plays the best five of all the
cards, while Omaha must play exactly two from the hand and three from the board.
"""
from collections.abc import Sequence
from dataclasses import dataclass
from itertools import combinations

from phevaluator import evaluate_cards, evaluate_omaha_cards

HOLDEM = "holdem"
OMAHA = "omaha"
OMAHA5 = "omaha5"
OMAHA6 = "omaha6"
HOLE_CARDS = {HOLDEM: 2, OMAHA: 4, OMAHA5: 5, OMAHA6: 6}
GAME_BY_HOLE_CARDS = {count: game for game, count in HOLE_CARDS.items()}

# phevaluator reads Omaha hands four cards at a time. These groups hold every pair
# of a longer hand at least once, so nothing is missed and little is read twice.
_FOURS = {
    4: ((0, 1, 2, 3),),
    5: ((0, 1, 2, 3), (0, 1, 2, 4), (0, 1, 3, 4)),
    6: ((0, 1, 2, 3), (0, 1, 4, 5), (2, 3, 4, 5)),
}

_RANKS = "23456789TJQKA"
_SUITS = "CDHS"

# The weakest rank in each category, strongest category first.
_CATEGORIES = (
    (1, "Royal Flush"),
    (10, "Straight Flush"),
    (166, "Four of a Kind"),
    (322, "Full House"),
    (1599, "Flush"),
    (1609, "Straight"),
    (2467, "Three of a Kind"),
    (3325, "Two Pair"),
    (6185, "Pair"),
    (7462, "High Card"),
)


@dataclass(frozen=True)
class SeatResult:
    won: bool  # every player who shares the best hand wins (a split pot)
    description: str


def parse_card(code: str) -> int:
    """A card as a number from 0 to 51. The ten may be written "10C" or "TC"."""
    text = code.strip().upper()
    rank, suit = text[:-1].replace("10", "T"), text[-1:]
    if len(rank) != 1 or rank not in _RANKS or not suit or suit not in _SUITS:
        raise ValueError(f"{code!r} is not a card")
    return _RANKS.index(rank) * 4 + _SUITS.index(suit)


def parse_table(
    hands: Sequence[Sequence[str]], board: Sequence[str], game: str
) -> tuple[list[list[int]], list[int]]:
    """Read every card, refusing a deal that one deck couldn't produce."""
    need = HOLE_CARDS[game]
    if any(len(hand) != need for hand in hands):
        raise ValueError(f"Every player needs {need} cards in this game")
    seen: set[int] = set()

    def read(codes: Sequence[str]) -> list[int]:
        cards = []
        for code in codes:
            card = parse_card(code)
            if card in seen:
                raise ValueError(f"{code} is on the table twice")
            seen.add(card)
            cards.append(card)
        return cards

    return [read(hand) for hand in hands], read(board)


def hand_rank(hole: Sequence[int], board: Sequence[int], game: str) -> int:
    """Rank of the best hand a player can make. Lower is stronger."""
    if game == HOLDEM:
        return evaluate_cards(*hole, *board)
    if len(board) == 5:
        return min(
            evaluate_omaha_cards(*board, hole[a], hole[b], hole[c], hole[d])
            for a, b, c, d in _FOURS[len(hole)]
        )
    return min(
        evaluate_cards(*two, *three)
        for two in combinations(hole, 2)
        for three in combinations(board, 3)
    )


def describe(rank: int) -> str:
    return next(name for weakest, name in _CATEGORIES if rank <= weakest)


def showdown(
    hands: Sequence[Sequence[str]], board: Sequence[str], game: str
) -> list[SeatResult]:
    """The result for each hand, in the order given. The board has 3 to 5 cards."""
    holes, community = parse_table(hands, board, game)
    ranks = [hand_rank(hole, community, game) for hole in holes]
    best = min(ranks)
    return [SeatResult(won=rank == best, description=describe(rank)) for rank in ranks]
