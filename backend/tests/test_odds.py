"""Win chances: known match-ups, honesty about estimates, and the bad beat meter."""
import random
from types import SimpleNamespace

import pytest

from app.services.odds import calculate
from app.services.street_equity import BadBeat, bad_beat, street_equities


def cards(text):
    return text.split()


def equities(hands, board="", game="holdem", seed=1):
    result = calculate([cards(h) for h in hands], cards(board), game, random.Random(seed))
    return result, [seat.equity for seat in result.seats]


# --- the numbers ---


@pytest.mark.parametrize(
    ("hands", "game", "expected"),
    [
        (["AS AD", "KS KD"], "holdem", 0.824),
        (["AS KS", "QH QD"], "holdem", 0.460),
        (["AS AD", ""], "holdem", 0.852),  # against unknown cards
        (["AS AD", "", ""], "holdem", 0.734),
    ],
)
def test_preflop_matches_published_odds(hands, game, expected):
    result, shares = equities(hands, game=game)
    assert 0 < result.margin < 0.02
    assert shares[0] == pytest.approx(expected, abs=0.02)
    assert sum(shares) == pytest.approx(1)


def test_the_flop_is_counted_exactly():
    # Nut flush draw and two overcards against queens: 990 possible run-outs.
    result, shares = equities(["AH KH", "QS QD"], "2H 7H 9C")
    assert (result.deals, result.margin) == (990, 0)
    assert shares == [pytest.approx(0.5414, abs=1e-4), pytest.approx(0.4586, abs=1e-4)]


def test_outs_and_current_hand():
    result, _ = equities(["AH KH", "QS QD"], "2H 7H 9C 3S")
    drawing, ahead = result.seats
    assert (drawing.outs, drawing.made) == (15, "High Card")  # 9 hearts, 3 aces, 3 kings
    assert (ahead.outs, ahead.made) == (None, "Pair")
    assert drawing.win == pytest.approx(15 / 44)


def test_a_finished_board_has_a_winner_or_a_split():
    _, shares = equities(["AH KH", "QS QD"], "2H 7H 9C 3S 5H")
    assert shares == [1, 0]
    result, shares = equities(["2C 3D", "4C 5D"], "AH KH QH JH 10H")
    assert shares == [0.5, 0.5]
    assert [seat.tie for seat in result.seats] == [1, 1]


def test_omaha_counts_two_cards_from_the_hand():
    # One heart is no flush draw in Omaha, so the ace of hearts has no outs there.
    result, shares = equities(["AH 2C 3D 4S", "KS KD 9C 8D"], "KH 7H 2H QH", "omaha")
    assert shares[1] == pytest.approx(1, abs=0.05)
    assert result.margin == 0


# --- the API ---


def _user(client):
    r = client.post(
        "/auth/signup",
        json={"email": "odds@x.com", "password": "password123", "display_name": "Idan"},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_odds_endpoint(client):
    me = _user(client)
    r = client.get(
        "/odds", params={"hand": ["AH,KH", "QS,QD"], "board": "2H,7H,9C"}, headers=me
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["deals"], body["margin"]) == (990, 0)
    assert body["seats"][0]["equity"] == pytest.approx(0.5414, abs=1e-4)
    assert body["seats"][0]["outs"] == 15


def test_odds_endpoint_allows_unknown_opponents(client):
    r = client.get("/odds", params={"hand": ["AH,KH", ""]}, headers=_user(client))
    assert r.status_code == 200
    seats = r.json()["seats"]
    assert seats[0]["equity"] > seats[1]["equity"]
    assert seats[0]["outs"] is None


@pytest.mark.parametrize(
    ("params", "message"),
    [
        ({"hand": ["AH,KH", "AH,QD"]}, "AH is on the table twice"),
        ({"hand": ["AH,KH", "QS"]}, "Every player needs 2 cards in this game"),
        ({"hand": ["AH,KH", "QS,QD"], "board": "2H,7H"}, "The board has no cards yet, or 3 to 5"),
        ({"hand": ["AH,KH", "QS,1X"]}, "'1X' is not a card"),
        ({"hand": [""] * 9, "game": "omaha6"}, "There aren't enough cards in the deck"),
    ],
)
def test_odds_endpoint_explains_impossible_tables(client, params, message):
    r = client.get("/odds", params=params, headers=_user(client))
    assert r.status_code == 422
    assert message in r.json()["detail"]


def test_odds_endpoint_needs_an_account(client):
    assert client.get("/odds", params={"hand": ["AH,KH", ""]}).status_code == 401


# --- the bad beat meter ---


def _player(won, **equity):
    return SimpleNamespace(won=won, equity_by_street=equity or None)


def test_bad_beat_is_the_loser_who_was_furthest_ahead():
    beat = bad_beat([_player(True, flop=0.1, turn=0.09), _player(False, flop=0.9, turn=0.91)])
    assert (beat.seat, beat.street, beat.equity) == (1, "turn", 0.91)
    assert str(beat) == "was 91% to win on the turn"


def test_no_bad_beat_without_a_big_favourite_a_winner_or_numbers():
    assert bad_beat([_player(True, flop=0.4), _player(False, flop=0.6)]) is None
    assert bad_beat([_player(False, flop=0.9), _player(False, flop=0.1)]) is None
    assert bad_beat([_player(True), _player(False)]) is None


def test_a_lost_hand_was_never_a_sure_thing():
    assert "was >99% to win" in str(BadBeat(0, "turn", 0.9981))


def test_street_equities_only_when_they_can_be_known():
    board = cards("2H 7H 9C 3S 5H")
    known = street_equities(board, [cards("AH KH"), cards("QS QD")])
    assert known[0] == {"flop": 0.5414, "turn": 0.3409}
    assert street_equities(board, [cards("AH KH"), []]) == [None, None]  # a mucked hand
    assert street_equities(board, [cards("AH KH")]) == [None]
    assert street_equities(board[:3], [cards("AH KH"), cards("QS QD")]) == [None, None]
    assert street_equities(board, [cards("AH KH"), cards("AH QD")]) == [None, None]


def test_saving_and_editing_a_hand_stores_the_odds(client):
    me = _user(client)
    hand = {
        "board": ["2H", "7H", "9C", "3S", "QC"],
        "winning_hand": "Three of a Kind",
        "players": [
            {"name": "Idan", "hole_cards": ["AS", "AD"], "won": False},
            {"name": "Dana", "hole_cards": ["QS", "QD"], "won": True},
        ],
    }
    saved = client.post("/me/hands", json=hand, headers=me).json()
    assert saved["bad_beat"]["seat"] == 0
    assert saved["bad_beat"]["street"] == "turn"
    assert saved["bad_beat"]["equity"] == pytest.approx(42 / 44, abs=1e-3)
    assert set(saved["players"][0]["equity_by_street"]) == {"flop", "turn"}
    image = client.get(f"/hands/{saved['id']}/card-image", headers=me)
    assert image.headers["content-type"] == "image/png"

    # The river was misread: the aces held after all.
    hand["board"][4] = "KC"
    hand["players"][0]["won"], hand["players"][1]["won"] = True, False
    edited = client.patch(f"/hands/{saved['id']}", json=hand, headers=me).json()
    assert edited["bad_beat"] is None
    assert edited["players"][0]["equity_by_street"]["turn"] == pytest.approx(42 / 44, abs=1e-3)
