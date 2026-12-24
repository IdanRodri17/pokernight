"""Shareable hand-card image (Phase 3, Step 13C):

- LocalMediaStorage save/load/exists + path-traversal guard
- the renderer returns valid PNG bytes
- GET /hands/{id}/card-image returns image/png, is cached, and is membership-gated
"""
import pytest
from PIL import Image, ImageDraw

from app.main import app
from app.services.card_image import render_hand
from app.services.drawing import LTR, load_font
from app.services.storage import LocalMediaStorage, _safe_key, get_media_storage

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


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
    "board": ["2H", "7S", "AH", "KD", "5C"],
    "players": [
        {"name": "Idan", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Two Pair"},
        {"name": "Moshe", "hole_cards": ["9D", "9C"], "won": False, "hand_description": "Pair"},
    ],
    "pot": 12000,
    "winning_hand": "Two Pair",
}


# --- storage unit ---

def test_local_storage_roundtrip(tmp_path):
    s = LocalMediaStorage(str(tmp_path))
    assert s.exists("hands/x.png") is False
    assert s.load("hands/x.png") is None
    s.save("hands/x.png", b"hello", "image/png")
    assert s.exists("hands/x.png") is True
    assert s.load("hands/x.png") == b"hello"


def test_safe_key_blocks_traversal():
    assert _safe_key("hands/abc.png") == "hands/abc.png"
    for bad in ["hands/../../etc/passwd", "../..", "..\\..\\x", "C:/Windows/x", "/etc/passwd", ""]:
        with pytest.raises(ValueError):
            _safe_key(bad)


# --- renderer unit ---

def test_render_hand_returns_png_bytes():
    png = render_hand(HAND["board"], HAND["players"], "Two Pair", 12000, "ILS")
    assert png[:8] == PNG_MAGIC
    assert len(png) > 1000


def test_render_hand_tolerates_missing_pieces():
    png = render_hand([], [{"name": "Solo", "hole_cards": [], "won": False}], None, None, "USD")
    assert png[:8] == PNG_MAGIC


# --- endpoint ---

def test_a_hebrew_name_stays_in_front_of_the_english_words():
    def left_edge(text):
        img = Image.new("L", (300, 60))
        ImageDraw.Draw(img).text((10, 10), text, font=load_font(30), fill=255, **LTR)
        return img.crop((0, 0, 40, 60)).tobytes()

    assert left_edge("דנה wins") == left_edge("דנה")


def test_card_image_endpoint_returns_png(client, tmp_path):
    app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(str(tmp_path))
    try:
        tok = _signup(client, "ci1@x.com", "Host")
        gid = _group(client, tok)
        hand = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()

        r = client.get(f"/hands/{hand['id']}/card-image", headers=_auth(tok))
        assert r.status_code == 200, r.text
        assert r.headers["content-type"] == "image/png"
        assert r.content[:8] == PNG_MAGIC
        # cached under a currency-scoped key; second request serves the blob
        assert len(list(tmp_path.glob(f"hands/{hand['id']}-*-{hand['currency']}.png"))) == 1
        assert client.get(f"/hands/{hand['id']}/card-image", headers=_auth(tok)).status_code == 200
    finally:
        app.dependency_overrides.pop(get_media_storage, None)


def test_card_image_requires_membership(client, tmp_path):
    app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(str(tmp_path))
    try:
        owner = _signup(client, "ci2a@x.com", "Owner")
        gid = _group(client, owner)
        hand = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(owner)).json()
        outsider = _signup(client, "ci2b@x.com", "Out")
        assert client.get(f"/hands/{hand['id']}/card-image", headers=_auth(outsider)).status_code == 404
    finally:
        app.dependency_overrides.pop(get_media_storage, None)
