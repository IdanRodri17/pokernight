"""Render a shareable hand-card PNG (board + players + winner + pot).

Pure rendering (no DB): the router passes plain dicts. Uses Pillow; a TrueType
font is loaded from common Linux/Windows paths (DejaVu Sans ships in the Docker
image), falling back to Pillow's default so it never hard-fails.
"""
import io
import math

from PIL import Image, ImageChops, ImageDraw, ImageFont, features

W = 720
CW, CH, GAP = 70, 98, 12
RAIL_W = 14  # wood rail framing the felt

# Felt & Foil palette: real felt under a polished rail, gold foil for the winner.
WOOD = (58, 42, 18)  # the rail
FELT_TOP = (21, 84, 62)
FELT_BOTTOM = (6, 36, 27)
FOIL_TOP = (243, 226, 166)
FOIL_BOTTOM = (154, 107, 19)
FOIL_TEXT = (61, 41, 6)
WIN_TINT_TOP = (60, 47, 14)
WIN_TINT_BOTTOM = (26, 21, 8)
CHIP = (212, 160, 42)
CHIP_RING = (240, 216, 148)
PANEL = (23, 23, 23)
PANEL_OUTLINE = (45, 45, 45)
WIN_OUTLINE = (212, 160, 42)
WHITE = (255, 255, 255)
CARD_BORDER = (205, 205, 205)
RED = (220, 38, 38)
BLACK = (24, 24, 24)
MUTED = (163, 163, 163)
GOLD = (253, 224, 99)
GOLD_SOFT = (252, 211, 77)
FELT_LABEL = (110, 231, 183)

SUITS = {"S": "♠", "H": "♥", "D": "♦", "C": "♣"}
CURRENCY = {"ILS": "₪", "USD": "$", "EUR": "€", "GBP": "£"}

_FONT_PATHS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans.ttf",
    "C:\\Windows\\Fonts\\arial.ttf",
    "C:\\Windows\\Fonts\\seguisym.ttf",
]


# English word order, even when a sentence starts with a Hebrew name: "דנה wins",
# not "wins דנה". Only the raqm text engine reorders words, or knows this option.
LTR = {"direction": "ltr"} if features.check("raqm") else {}


def _font(size: int) -> ImageFont.ImageFont:
    for path in _FONT_PATHS:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def _paste_gradient(img, box, top, bottom, radius=0, horizontal=False) -> None:
    """Fill a (rounded) box in img with a 2-stop linear gradient."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    grad = Image.new("RGB", (w, h), top)
    gd = ImageDraw.Draw(grad)
    n = w if horizontal else h
    for i in range(n):
        t = i / max(1, n - 1)
        c = tuple(int(top[k] + (bottom[k] - top[k]) * t) for k in range(3))
        gd.line([(i, 0), (i, h)] if horizontal else [(0, i), (w, i)], fill=c)
    mask = None
    if radius > 0:
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    img.paste(grad, (x0, y0), mask)


def _sheen(img, box, radius=16, alpha=120) -> None:
    """Paste a top-down white highlight over a box (the foil 'shine')."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    overlay = Image.new("RGB", (w, h), WHITE)
    fade = Image.new("L", (w, h), 0)
    fd = ImageDraw.Draw(fade)
    for i in range(h):
        fd.line([(0, i), (w, i)], fill=int(alpha * (1 - i / max(1, h - 1))))
    rmask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(rmask).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    img.paste(overlay, (x0, y0), ImageChops.multiply(fade, rmask))


def _draw_star(draw, cx: float, cy: float, r: float, fill) -> None:
    """A 5-point gold star (winner marker) — drawn, not a font glyph, so it
    renders regardless of which font is available."""
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.42
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=fill)


def _money(minor: int, currency: str) -> str:
    sym = CURRENCY.get(currency, f"{currency} ")
    return f"{'-' if minor < 0 else ''}{sym}{abs(minor) / 100:.2f}"


def _parse(code: str) -> tuple[str, str]:
    c = (code or "").upper()
    return (c[:-1] or "?", c[-1:] or "S")


def _draw_card(draw, x, y, code, rank_f, suit_f) -> None:
    rank, suit = _parse(code)
    color = RED if suit in ("H", "D") else BLACK
    draw.rounded_rectangle([x, y, x + CW, y + CH], radius=8, fill=WHITE, outline=CARD_BORDER, width=2)
    draw.text((x + 7, y + 4), rank, font=rank_f, fill=color)
    draw.text((x + CW // 2, y + CH // 2), SUITS.get(suit, "?"), font=suit_f, fill=color, anchor="mm")


def _draw_cards(draw, cards, cx, y, rank_f, suit_f) -> None:
    n = len(cards)
    if not n:
        return
    total = n * CW + (n - 1) * GAP
    x = cx - total // 2
    for c in cards:
        _draw_card(draw, x, y, c, rank_f, suit_f)
        x += CW + GAP


def render_hand(
    board: list[str],
    players: list[dict],
    winning_hand: str | None,
    pot: int | None,
    currency: str,
) -> bytes:
    """players: [{name, hole_cards, won, hand_description}]. Returns PNG bytes."""
    rank_f, suit_f = _font(20), _font(34)
    title_f, name_f, small_f, label_f = _font(38), _font(26), _font(18), _font(16)
    cx = W // 2

    per_player = 195
    height = 30 + 120 + len(players) * per_player + (26 + CH + 16) + 70 + 30
    # Wood rail with an inset felt panel (top-lit gradient).
    img = Image.new("RGB", (W, height), WOOD)
    _paste_gradient(img, (RAIL_W, RAIL_W, W - RAIL_W, height - RAIL_W), FELT_TOP, FELT_BOTTOM, radius=26)
    draw = ImageDraw.Draw(img)

    y = 30
    winners = [p for p in players if p.get("won")]
    if winners:
        label = "Split pot" if len(winners) > 1 else (winners[0].get("name") or "Winner")
        title = f"{label} wins"
        tw = int(draw.textlength(title, font=title_f))
        banner_h = 90 if winning_hand else 64
        bw = min(W - 70, tw + 150)
        bx0 = cx - bw // 2
        # gold-foil banner: horizontal gradient + a top sheen
        _paste_gradient(img, (bx0, y, bx0 + bw, y + banner_h), FOIL_TOP, FOIL_BOTTOM, radius=18, horizontal=True)
        _sheen(img, (bx0, y, bx0 + bw, y + banner_h // 2), radius=18)
        ty = y + (32 if winning_hand else banner_h // 2)
        draw.text((cx + 14, ty), title, font=title_f, fill=FOIL_TEXT, anchor="mm", **LTR)
        _draw_star(draw, cx - tw / 2 - 6, ty, 15, FOIL_TEXT)
        if winning_hand:
            draw.text((cx, y + 66), winning_hand, font=small_f, fill=FOIL_TEXT, anchor="mm")
        y += banner_h + 22
    else:
        y += 20

    def draw_player(p: dict) -> None:
        nonlocal y
        won = bool(p.get("won"))
        has_desc = bool(p.get("hand_description"))
        block_h = 14 + 30 + CH + (24 if has_desc else 8) + 8
        if won:
            _paste_gradient(img, (40, y, W - 40, y + block_h), WIN_TINT_TOP, WIN_TINT_BOTTOM, radius=14)
            draw.rounded_rectangle([40, y, W - 40, y + block_h], radius=14, outline=WIN_OUTLINE, width=2)
        else:
            draw.rounded_rectangle(
                [40, y, W - 40, y + block_h], radius=14, fill=PANEL, outline=PANEL_OUTLINE, width=2
            )
        name = p.get("name") or "Player"
        draw.text((60, y + 12), name, font=name_f, fill=GOLD if won else WHITE)
        if won:
            nw = draw.textlength(name, font=name_f)
            _draw_star(draw, 60 + nw + 20, y + 12 + 14, 11, GOLD)
        if has_desc:
            draw.text(
                (W - 60, y + 16), p["hand_description"], font=small_f,
                fill=GOLD_SOFT if won else MUTED, anchor="ra",
            )
        _draw_cards(draw, p.get("hole_cards") or [], cx, y + 14 + 30, rank_f, suit_f)
        y += block_h + 14

    if players:
        draw_player(players[0])

    draw.text((cx, y + 4), "COMMUNITY", font=label_f, fill=FELT_LABEL, anchor="mm")
    _draw_cards(draw, board, cx, y + 22, rank_f, suit_f)
    y += 22 + CH + 16

    for p in players[1:]:
        draw_player(p)

    if pot is not None:
        text = f"Pot {_money(pot, currency)}"
        tw = draw.textlength(text, font=name_f)
        draw.text((cx, y + 18), text, font=name_f, fill=GOLD, anchor="mm")
        chip_x = cx - tw / 2 - 22
        draw.ellipse([chip_x - 11, y + 7, chip_x + 11, y + 29], fill=CHIP, outline=CHIP_RING, width=3)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
