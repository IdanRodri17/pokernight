"""The showdown rules: hand categories, Omaha's two-card rule, ties, bad input."""
import random
from itertools import combinations

import pytest
from phevaluator import evaluate_cards

from app.services.evaluator import (
    HOLDEM,
    HOLE_CARDS,
    OMAHA,
    OMAHA5,
    OMAHA6,
    hand_rank,
    parse_card,
    showdown,
)


def cards(text):
    return text.split()


def results(hands, board, game=HOLDEM):
    return [(r.won, r.description) for r in showdown([cards(h) for h in hands], cards(board), game)]


@pytest.mark.parametrize(
    ("hole", "board", "name"),
    [
        ("AS KS", "QS JS 10S 2C 3D", "Royal Flush"),
        ("8S 6S", "5S 7S 9S KC 2D", "Straight Flush"),
        ("AS 2S", "3S 4S 5S KC 9D", "Straight Flush"),  # the ace plays low
        ("KS KD", "KH KC 2D 9S 4D", "Four of a Kind"),
        ("KS KD", "KH 2C 2D 9S 4D", "Full House"),
        ("AS QS", "5S 7S 9S KC 2D", "Flush"),
        ("8H 6D", "5H 7S 9D KC 2S", "Straight"),
        ("2C 2D", "2H 7S 9D KC 4S", "Three of a Kind"),
        ("2C 7D", "2H 7S 9D KC 4S", "Two Pair"),
        ("AH 2D", "2H 7S 9D KC 4S", "Pair"),
        ("AH QD", "2H 7S 9D KC 4S", "High Card"),
    ],
)
def test_names_every_category(hole, board, name):
    assert results([hole], board) == [(True, name)]


def test_kicker_decides_between_equal_pairs():
    assert results(["AH KD", "AD QC"], "AS 7S 9D 3C 4S") == [(True, "Pair"), (False, "Pair")]


def test_split_pot_when_the_board_plays():
    assert results(["2H 3D", "2C 3S"], "AS KS QS JS 10S") == [
        (True, "Royal Flush"),
        (True, "Royal Flush"),
    ]


def test_more_than_two_players():
    out = results(["AH AD", "KH KD", "QH QD", "7C 2D"], "KS 7S 9D 3C 4S")
    assert [won for won, _ in out] == [False, True, False, False]


@pytest.mark.parametrize("board", ["KS 7S 9D", "KS 7S 9D 3C"])
def test_board_may_be_incomplete(board):
    assert results(["KH KD", "AH AD"], board)[0] == (True, "Three of a Kind")
    assert results(["KH KD 2C 3H", "AH AD 5C 6H"], board, OMAHA)[0] == (True, "Three of a Kind")


def test_omaha_needs_two_cards_from_the_hand():
    # Four hearts on the board and one in the hand is a flush in Hold'em only.
    board = "2H 7H 9H KH 8S"
    assert results(["AH QS"], board) == [(True, "Flush")]
    assert results(["AH QS JD 4C"], board, OMAHA) == [(True, "High Card")]
    # Four of a kind on the board can't be played either: two must come from the hand.
    assert results(["AH KS QD JC"], "9S 9H 9D 9C 2S", OMAHA) == [(True, "Three of a Kind")]


@pytest.mark.parametrize(
    ("game", "hero", "villain"),
    [
        (OMAHA, "AS KS 7D 2C", "9H 9C 4D 3C"),
        (OMAHA5, "7D 2C 3H AS KS", "9H 9C 4D 3C 5H"),
        (OMAHA6, "7D 2C 3H 6H AS KS", "9H 9C 4D 3C 5H 8H"),
    ],
)
def test_every_omaha_size_finds_the_best_two_cards(game, hero, villain):
    out = results([hero, villain], "QS JS 4S 9D 2D", game)
    assert out == [(True, "Flush"), (False, "Three of a Kind")]


@pytest.mark.parametrize("game", [OMAHA, OMAHA5, OMAHA6])
def test_omaha_shortcut_matches_trying_every_combination(game):
    rng = random.Random(1)
    for _ in range(150):
        cards = rng.sample(range(52), HOLE_CARDS[game] + 5)
        hole, board = cards[5:], cards[:5]
        slow = min(
            evaluate_cards(*two, *three)
            for two in combinations(hole, 2)
            for three in combinations(board, 3)
        )
        assert hand_rank(hole, board, game) == slow


def test_ten_can_be_written_two_ways():
    assert parse_card("10C") == parse_card("TC") == parse_card("tc")


@pytest.mark.parametrize("code", ["", "S", "1S", "A", "AX", "11S", "100S"])
def test_rejects_things_that_are_not_cards(code):
    with pytest.raises(ValueError, match="is not a card"):
        parse_card(code)


def test_rejects_an_impossible_deal():
    with pytest.raises(ValueError, match="AS is on the table twice"):
        results(["AS KD", "QH QC"], "AS 7S 9D")
    with pytest.raises(ValueError, match="needs 4 cards"):
        results(["AS KD"], "2S 7S 9D", OMAHA)
