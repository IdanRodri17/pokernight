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
    assert body["quality"]["ok"] is True
    assert body["quality"]["cards_detected"] == 9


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
