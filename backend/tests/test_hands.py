"""POST /hands/detect (Phase 3, Step 11) — authenticated PokerVision proxy.

PokerVision is monkeypatched; these tests never hit the network. The detector
response shape mirrors test_public.py's FAKE.
"""
from app.config import settings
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


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _img():
    return {"file": ("hand.jpg", b"\xff\xd8\xff", "image/jpeg")}


def test_detect_requires_auth(client):
    # no Authorization header -> 401 before any detection
    r = client.post("/hands/detect", files=_img())
    assert r.status_code == 401


def test_detect_maps_board_players_quality(client, monkeypatch):
    monkeypatch.setattr(pokervision, "detect_from_image", lambda *a, **k: FAKE)
    tok = _signup(client, "hd1@x.com")
    r = client.post("/hands/detect", files=_img(), headers=_auth(tok))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["board"] == ["2H", "7S", "AH", "KD", "5C"]
    assert len(body["players"]) == 2
    assert body["players"][0]["name"] == "Player 1"
    assert body["players"][0]["hole_cards"] == ["AS", "KS"]
    assert body["players"][0]["hand_description"] == "Pair of Aces"
    assert body["winning_hand"] == "Pair of Aces"  # the detector's called winner
    assert body["tie"] is False
    assert body["players"][0]["won"] is True
    assert body["players"][1]["won"] is False
    assert body["quality"]["ok"] is True
    assert body["quality"]["cards_detected"] == 9


def test_evaluate_winner_requires_auth(client):
    r = client.post(
        "/hands/evaluate",
        json={"player1_cards": ["AS", "KS"], "community_cards": ["2H"], "player2_cards": ["9D", "9C"]},
    )
    assert r.status_code == 401


def test_evaluate_winner_maps_result(client, monkeypatch):
    monkeypatch.setattr(pokervision, "evaluate", lambda *a, **k: FAKE)
    tok = _signup(client, "ev1@x.com")
    r = client.post(
        "/hands/evaluate",
        json={
            "player1_cards": ["AS", "KS"],
            "community_cards": ["2H", "7S", "AH", "KD", "5C"],
            "player2_cards": ["9D", "9C"],
        },
        headers=_auth(tok),
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["winning_hand"] == "Pair of Aces"
    assert body["tie"] is False
    assert [p["won"] for p in body["players"]] == [True, False]
    assert body["players"][0]["hand_description"] == "Pair of Aces"


def test_evaluate_winner_service_down_is_502(client, monkeypatch):
    def boom(*a, **k):
        raise pokervision.PokerVisionError("down")

    monkeypatch.setattr(pokervision, "evaluate", boom)
    tok = _signup(client, "ev2@x.com")
    r = client.post(
        "/hands/evaluate",
        json={"player1_cards": ["AS", "KS"], "community_cards": ["2H"], "player2_cards": ["9D", "9C"]},
        headers=_auth(tok),
    )
    assert r.status_code == 502


def test_evaluate_tie_marks_all_won_and_falls_back_to_hand(client, monkeypatch):
    tie_response = {
        "game_analysis": {
            "community_cards": ["2H", "7S", "AH", "KD", "5C"],
            "players": [
                {"name": "Player 1", "hole_cards": ["AC", "AD"], "hand_description": "Flush"},
                {"name": "Player 2", "hole_cards": ["AS", "AH"], "hand_description": "Flush"},
            ],
            "tie": True,  # no single "winner" object
        },
    }
    monkeypatch.setattr(pokervision, "evaluate", lambda *a, **k: tie_response)
    tok = _signup(client, "ev3@x.com")
    r = client.post(
        "/hands/evaluate",
        json={
            "player1_cards": ["AC", "AD"],
            "community_cards": ["2H", "7S", "AH", "KD", "5C"],
            "player2_cards": ["AS", "AH"],
        },
        headers=_auth(tok),
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["tie"] is True
    assert [p["won"] for p in body["players"]] == [True, True]
    assert body["winning_hand"] == "Flush"  # falls back to a tied player's hand


def test_detect_surfaces_low_quality_without_failing(client, monkeypatch):
    bad = {
        **FAKE,
        "game_analysis": {"community_cards": ["AH"], "players": [], "tie": False},
        "photo_quality": {"ok": False, "reasons": ["too few cards"], "cards_detected": 2},
    }
    monkeypatch.setattr(pokervision, "detect_from_image", lambda *a, **k: bad)
    tok = _signup(client, "hd2@x.com")
    r = client.post("/hands/detect", files=_img(), headers=_auth(tok))
    # detection succeeds; the retake gate is the quality flag, not an HTTP error
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["board"] == ["AH"]
    assert body["players"] == []  # a board-only / unreadable-hole-cards photo
    quality = body["quality"]
    assert quality["ok"] is False
    assert "too few cards" in quality["reasons"]
    assert quality["cards_detected"] == 2


def test_detect_accepts_octet_stream(client, monkeypatch):
    # mobile/HEIC uploads often arrive as application/octet-stream
    monkeypatch.setattr(pokervision, "detect_from_image", lambda *a, **k: FAKE)
    tok = _signup(client, "hd1b@x.com")
    r = client.post(
        "/hands/detect",
        files={"file": ("hand", b"\xff\xd8\xff", "application/octet-stream")},
        headers=_auth(tok),
    )
    assert r.status_code == 200, r.text
    assert r.json()["board"] == ["2H", "7S", "AH", "KD", "5C"]


def test_detect_defaults_quality_when_absent(client, monkeypatch):
    monkeypatch.setattr(
        pokervision,
        "detect_from_image",
        lambda *a, **k: {"game_analysis": {"community_cards": ["AH"], "players": []}},
    )
    tok = _signup(client, "hd3@x.com")
    r = client.post("/hands/detect", files=_img(), headers=_auth(tok))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["board"] == ["AH"]
    assert body["quality"] == {"ok": True, "reasons": [], "cards_detected": 0}


def test_detect_rejects_non_image(client, monkeypatch):
    monkeypatch.setattr(pokervision, "detect_from_image", lambda *a, **k: FAKE)
    tok = _signup(client, "hd4@x.com")
    r = client.post(
        "/hands/detect",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        headers=_auth(tok),
    )
    assert r.status_code == 415


def test_detect_rejects_empty_upload(client):
    tok = _signup(client, "hd5@x.com")
    r = client.post(
        "/hands/detect",
        files={"file": ("hand.jpg", b"", "image/jpeg")},
        headers=_auth(tok),
    )
    assert r.status_code == 400


def test_detect_rejects_too_large(client, monkeypatch):
    monkeypatch.setattr(pokervision, "detect_from_image", lambda *a, **k: FAKE)
    monkeypatch.setattr(settings, "max_upload_bytes", 3)
    tok = _signup(client, "hd6@x.com")
    r = client.post(
        "/hands/detect",
        files={"file": ("hand.jpg", b"xxxxx", "image/jpeg")},
        headers=_auth(tok),
    )
    assert r.status_code == 413


def test_detect_service_down_is_502(client, monkeypatch):
    def boom(*a, **k):
        raise pokervision.PokerVisionError("The card-reading service is unreachable.")

    monkeypatch.setattr(pokervision, "detect_from_image", boom)
    tok = _signup(client, "hd7@x.com")
    r = client.post("/hands/detect", files=_img(), headers=_auth(tok))
    assert r.status_code == 502


# --- persistence (Step 12) ---


HAND = {
    "board": ["2H", "7S", "AH", "KD", "5C"],
    "players": [
        {"name": "Player 1", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Two Pair"},
        {"name": "Player 2", "hole_cards": ["9D", "9C"], "won": False, "hand_description": "Pair"},
    ],
    "tags": ["bad_beat"],
    "pot": 12000,
    "notes": "brutal river",
    "winning_hand": "Two Pair",
}


def _group(client, tok, name="G"):
    return client.post("/groups", json={"name": name}, headers=_auth(tok)).json()["id"]


def test_create_and_get_hand(client):
    tok = _signup(client, "hl1@x.com", "Host")
    gid = _group(client, tok)
    r = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["board"] == HAND["board"]
    assert body["pot"] == 12000
    assert body["tags"] == ["bad_beat"]
    assert body["notes"] == "brutal river"
    assert body["currency"] == "ILS"
    assert body["winning_hand"] == "Two Pair"
    assert len(body["players"]) == 2
    assert [p["name"] for p in body["players"]] == ["Player 1", "Player 2"]  # input order
    assert body["players"][0]["won"] is True
    assert body["players"][0]["hole_cards"] == ["AS", "KS"]
    assert body["players"][0]["hand_description"] == "Two Pair"

    hid = body["id"]
    got = client.get(f"/hands/{hid}", headers=_auth(tok)).json()
    assert got["id"] == hid
    assert len(got["players"]) == 2


def test_list_hands_newest_first_with_counts(client):
    tok = _signup(client, "hl2@x.com", "Host")
    gid = _group(client, tok)
    client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok))
    client.post(f"/groups/{gid}/hands", json={**HAND, "notes": "second"}, headers=_auth(tok))
    rows = client.get(f"/groups/{gid}/hands", headers=_auth(tok)).json()
    assert len(rows) == 2
    assert rows[0]["player_count"] == 2
    assert "bad_beat" in rows[0]["tags"]
    assert rows[0]["winner_name"] == "Player 1"
    assert rows[0]["location"] is None  # not linked to a session


def test_list_hands_carries_winner_and_session_location(client):
    tok = _signup(client, "hl2b@x.com", "Host")
    gid = _group(client, tok)
    sid = client.post(
        f"/groups/{gid}/sessions", json={"location": "Idan's place"}, headers=_auth(tok)
    ).json()["id"]
    client.post(f"/groups/{gid}/hands", json={**HAND, "session_id": sid}, headers=_auth(tok))
    rows = client.get(f"/groups/{gid}/hands", headers=_auth(tok)).json()
    assert rows[0]["location"] == "Idan's place"
    assert rows[0]["winner_name"] == "Player 1"


def test_list_hands_marks_split_pot(client):
    tok = _signup(client, "hl2c@x.com", "Host")
    gid = _group(client, tok)
    split = {
        **HAND,
        "players": [
            {"name": "A", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Straight"},
            {"name": "B", "hole_cards": ["AD", "KC"], "won": True, "hand_description": "Straight"},
        ],
    }
    client.post(f"/groups/{gid}/hands", json=split, headers=_auth(tok))
    rows = client.get(f"/groups/{gid}/hands", headers=_auth(tok)).json()
    assert rows[0]["winner_name"] == "Split pot"


def test_create_hand_linked_to_session(client):
    tok = _signup(client, "hl3@x.com", "Host")
    gid = _group(client, tok)
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(tok)).json()["id"]
    r = client.post(f"/groups/{gid}/hands", json={**HAND, "session_id": sid}, headers=_auth(tok))
    assert r.status_code == 201, r.text
    assert r.json()["session_id"] == sid


def test_create_hand_rejects_session_from_another_group(client):
    tok = _signup(client, "hl4@x.com", "Host")
    g1 = _group(client, tok, "G1")
    g2 = _group(client, tok, "G2")
    sid2 = client.post(f"/groups/{g2}/sessions", json={}, headers=_auth(tok)).json()["id"]
    r = client.post(f"/groups/{g1}/hands", json={**HAND, "session_id": sid2}, headers=_auth(tok))
    assert r.status_code == 404


def test_create_hand_validates_board_size(client):
    tok = _signup(client, "hl5@x.com", "Host")
    gid = _group(client, tok)
    r = client.post(f"/groups/{gid}/hands", json={**HAND, "board": ["AH", "KD"]}, headers=_auth(tok))
    assert r.status_code == 422


def test_create_hand_requires_a_player(client):
    tok = _signup(client, "hl6@x.com", "Host")
    gid = _group(client, tok)
    r = client.post(f"/groups/{gid}/hands", json={**HAND, "players": []}, headers=_auth(tok))
    assert r.status_code == 422


def test_create_hand_accepts_a_member_user_id(client):
    host = _signup(client, "hl8@x.com", "Host")
    gid = _group(client, host)
    host_id = client.get(f"/groups/{gid}", headers=_auth(host)).json()["members"][0]["user_id"]
    payload = {
        **HAND,
        "players": [{"name": "Host", "hole_cards": ["AS", "KS"], "won": True, "user_id": host_id}],
    }
    r = client.post(f"/groups/{gid}/hands", json=payload, headers=_auth(host))
    assert r.status_code == 201, r.text
    assert r.json()["players"][0]["user_id"] == host_id


def test_create_hand_rejects_player_mapped_to_non_member(client):
    host = _signup(client, "hl9a@x.com", "Host")
    g1 = _group(client, host, "G1")
    other = _signup(client, "hl9b@x.com", "Other")
    g2 = _group(client, other, "G2")
    other_id = client.get(f"/groups/{g2}", headers=_auth(other)).json()["members"][0]["user_id"]
    payload = {
        **HAND,
        "players": [{"name": "X", "hole_cards": ["AS", "KS"], "won": True, "user_id": other_id}],
    }
    r = client.post(f"/groups/{g1}/hands", json=payload, headers=_auth(host))
    assert r.status_code == 404


def test_hands_require_membership(client):
    owner = _signup(client, "hl7a@x.com", "Owner")
    gid = _group(client, owner)
    hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(owner)).json()["id"]
    outsider = _signup(client, "hl7b@x.com", "Out")
    assert client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(outsider)).status_code == 404
    assert client.get(f"/groups/{gid}/hands", headers=_auth(outsider)).status_code == 404
    assert client.get(f"/hands/{hid}", headers=_auth(outsider)).status_code == 404
