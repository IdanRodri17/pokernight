"""Guest winner identifier: the PokerVision response is mapped correctly, the
service-down case surfaces as 502, and corrections forward the fixed cards.
PokerVision itself is monkeypatched — these tests never hit the network."""
from app.services import pokervision

FAKE = {
    "game_analysis": {
        "community_cards": ["2H", "7S", "AH", "KD", "5C"],
        "players": [
            {"id": 1, "name": "Player 1", "position": "left",
             "hole_cards": ["AS", "KS"], "hand_description": "Pair of Aces"},
            {"id": 2, "name": "Player 2", "position": "right",
             "hole_cards": ["9D", "9C"], "hand_description": "Pair of Nines"},
        ],
        "winner": {"id": 1, "name": "Player 1", "winning_hand": "Pair of Aces"},
        "tie": False,
    },
    "photo_quality": {"ok": True, "reasons": [], "cards_detected": 9},
    "cards_detected": ["AS", "KS", "9D", "9C", "2H", "7S", "AH", "KD", "5C"],
}


def test_public_winner_maps_pokervision(client, monkeypatch):
    monkeypatch.setattr(pokervision, "detect_from_image", lambda *a, **k: FAKE)
    r = client.post("/public/winner", files={"file": ("hand.jpg", b"x", "image/jpeg")})
    assert r.status_code == 200
    body = r.json()
    assert body["winner_name"] == "Player 1"
    assert body["winning_hand"] == "Pair of Aces"
    assert body["community_cards"] == ["2H", "7S", "AH", "KD", "5C"]
    assert len(body["players"]) == 2
    assert body["players"][0]["hole_cards"] == ["AS", "KS"]


def test_public_winner_service_down_is_502(client, monkeypatch):
    def boom(*a, **k):
        raise pokervision.PokerVisionError("down")

    monkeypatch.setattr(pokervision, "detect_from_image", boom)
    r = client.post("/public/winner", files={"file": ("hand.jpg", b"x", "image/jpeg")})
    assert r.status_code == 502


def test_public_evaluate_forwards_corrected_cards(client, monkeypatch):
    captured = {}

    def fake_eval(p1, community, p2):
        captured["args"] = (p1, community, p2)
        return FAKE

    monkeypatch.setattr(pokervision, "evaluate", fake_eval)
    r = client.post(
        "/public/evaluate-winner",
        json={
            "player1_cards": ["AS", "KS"],
            "community_cards": ["2H", "7S", "AH", "KD", "5C"],
            "player2_cards": ["9D", "9C"],
        },
    )
    assert r.status_code == 200
    assert captured["args"] == (
        ["AS", "KS"], ["2H", "7S", "AH", "KD", "5C"], ["9D", "9C"]
    )
    assert r.json()["winner_name"] == "Player 1"
