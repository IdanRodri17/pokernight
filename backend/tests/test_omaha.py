"""Omaha hands: judged by Omaha rules, saved with their game, shown on the card."""
import pytest

from app.services.card_image import render_hand


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _group(client, tok, name="G"):
    return client.post("/groups", json={"name": name}, headers=_auth(tok)).json()["id"]


HAND = {
    "game_type": "omaha",
    "board": ["2H", "7H", "9H", "KH", "8S"],
    "players": [
        {"name": "Idan", "hole_cards": ["AH", "QS", "JD", "4C"], "won": False},
        {"name": "Dana", "hole_cards": ["3H", "4H", "5C", "5D"], "won": True},
    ],
}


def test_the_game_changes_who_wins(client):
    # One heart is enough for a flush in Hold'em; Omaha needs two from the hand.
    tok = _signup(client, "om1@x.com")

    def winners(game, hands):
        r = client.post(
            "/hands/evaluate",
            json={"game_type": game, "board": HAND["board"], "hands": hands},
            headers=_auth(tok),
        )
        return [p["won"] for p in r.json()["players"]]

    assert winners("holdem", [["AH", "QS"], ["3H", "4H"]]) == [True, False]
    assert winners("omaha", [p["hole_cards"] for p in HAND["players"]]) == [False, True]


def test_game_is_saved_listed_and_editable(client):
    tok = _signup(client, "om2@x.com")
    gid = _group(client, tok)
    hand = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()
    assert hand["game_type"] == "omaha"
    assert len(hand["players"][0]["hole_cards"]) == 4

    listed = client.get(f"/groups/{gid}/hands", headers=_auth(tok)).json()
    assert [h["game_type"] for h in listed] == ["omaha"]

    players = [{"name": "Idan", "hole_cards": ["AH", "QS", "JD", "4C", "3C", "2C"], "won": True}]
    edited = client.patch(
        f"/hands/{hand['id']}",
        json={**HAND, "game_type": "omaha6", "players": players},
        headers=_auth(tok),
    ).json()
    assert edited["game_type"] == "omaha6"


def test_personal_folder_keeps_the_game_and_holdem_is_the_default(client):
    tok = _signup(client, "om3@x.com")
    holdem = {"board": ["2H", "7S", "AH"], "players": [{"name": "Me", "hole_cards": ["AS", "KS"]}]}
    client.post("/me/hands", json=HAND, headers=_auth(tok))
    client.post("/me/hands", json=holdem, headers=_auth(tok))
    games = {h["game_type"] for h in client.get("/me/hands", headers=_auth(tok)).json()}
    assert games == {"omaha", "holdem"}


@pytest.mark.parametrize("change", [{"game_type": "holdem"}, {"game_type": "stud"}])
def test_rejects_too_many_cards_or_an_unknown_game(client, change):
    tok = _signup(client, "om4@x.com")
    r = client.post("/me/hands", json={**HAND, **change}, headers=_auth(tok))
    assert r.status_code == 422


def test_share_image_renders_six_cards():
    six = {"name": "Dana", "hole_cards": ["AS", "KS", "QS", "JS", "10S", "9S"], "won": True}
    png = render_hand(HAND["board"], [six], "Flush", None, "ILS", "omaha6")
    assert png.startswith(b"\x89PNG")
