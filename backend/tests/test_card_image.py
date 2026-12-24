"""Shareable hand-card image (Phase 3, Step 13C):

- LocalMediaStorage save/load/exists + path-traversal guard
- the renderer returns valid PNG bytes
- GET /hands/{id}/card-image returns image/png, is cached, and is membership-gated
"""
import io

import pytest
from PIL import Image

from app.main import app
from app.services.card_image import Seat, render_hand
from app.services.drawing import Picture, format_money
from app.services.palette import CLOTHS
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

def _image(png: bytes) -> Image.Image:
    return Image.open(io.BytesIO(png)).convert("RGB")


def _is_gold(color: tuple[int, int, int]) -> bool:
    red, green, blue = color
    return red > 190 and green > 140 and red - blue > 50


def test_the_winner_is_on_top_in_gold():
    png = render_hand(
        HAND["board"],
        [Seat("Moshe", ["9D", "9C"], made="Pair"), Seat("Idan", ["AS", "KS"], True, "Two Pair")],
        12000,
        "ILS",
        cloth=CLOTHS[0],
        place="Thursday Night",
    )
    assert png[:8] == PNG_MAGIC
    image = _image(png)
    assert image.width == 1080
    # Down the left side: first the winner, then the board and somebody else.
    edge = [_is_gold(image.getpixel((68, y))) for y in range(image.height)]
    assert any(edge[: image.height // 2])
    assert not any(edge[image.height // 2 :])


@pytest.mark.parametrize(
    ("board", "seats"),
    [
        ([], [Seat("Solo", [])]),
        (["2H", "7S", "AH"], []),
        (["2H", "??"], [Seat("🃏", ["AS"]), Seat("Player 2", ["KS", "KD"], True)]),
        ([], [Seat("A name that is far too long for a phone " * 2, ["10S", "10D"])]),
    ],
)
def test_a_hand_with_missing_or_odd_pieces_still_has_a_picture(board, seats):
    assert _image(render_hand(board, seats, None, "USD", cloth=CLOTHS[1])).width == 1080


@pytest.mark.parametrize("name", ["Idan", "דניאל", "A name that is far too long " * 3])
def test_a_bad_beat_gets_a_line_that_fits(name):
    def picture(beat):
        seats = [Seat("Dana", ["QS", "QD"], True), Seat(name, ["AS", "AD"])]
        return _image(render_hand(HAND["board"], seats, None, "ILS", cloth=CLOTHS[0], beat=beat))

    plain, told = picture(None), picture((name, "was 95% to win on the turn"))
    assert told.height > plain.height
    # The cloth to the left and right of the line stays free.
    line = (told.height - 3 * (20 + 32 + 2 * 16), told.height - 3 * (32 + 2 * 16))
    for x in (0, told.width - 3 * 18):
        strip = told.crop((x, line[0], x + 3 * 18, line[1]))
        assert max(high for _, high in strip.getextrema()) < 200


def test_a_hebrew_name_stays_in_front_of_the_english_words():
    def left_edge(text):
        picture = Picture(200, 40, CLOTHS[0])
        picture.text(10, 30, text, 20)
        return _image(picture.png()).crop((0, 0, 90, 120)).tobytes()

    assert left_edge("דנה won") == left_edge("דנה")


def test_a_letter_no_font_has_is_left_out():
    assert Picture.measure("Zoë 🫨", 20) == Picture.measure("Zoë", 20)


@pytest.mark.parametrize(
    ("minor", "currency", "written"),
    [
        (124000, "ILS", "₪1,240"),
        (1250, "USD", "$12.50"),
        (-3000, "ILS", "−₪30"),
        (0, "EUR", "€0"),
        (5000, "CHF", "CHF 50"),
    ],
)
def test_money_is_written_as_on_the_web(minor, currency, written):
    assert format_money(minor, currency) == written


# --- endpoint ---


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
