"""Render a shareable hand-card PNG (board + players + winner + pot).

Pure rendering (no DB): the router passes plain dicts. Uses Pillow; a TrueType
font is loaded from common Linux/Windows paths (DejaVu Sans ships in the Docker
image), falling back to Pillow's default so it never hard-fails.
"""
import io
import math

from PIL import Image, ImageDraw, ImageFont

W = 720
CW, CH, GAP = 70, 98, 12

BG = (8, 38, 28)  # felt green
PANEL = (23, 23, 23)
PANEL_OUTLINE = (45, 45, 45)
WIN_BG = (52, 40, 10)
WIN_OUTLINE = (245, 158, 11)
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


def _font(size: int) -> ImageFont.ImageFont:
    for path in _FONT_PATHS:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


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
    title_f, name_f, small_f, label_f = _font(40), _font(26), _font(18), _font(16)
    cx = W // 2

    per_player = 195
    height = 30 + 100 + len(players) * per_player + (26 + CH + 16) + 60 + 30
    img = Image.new("RGB", (W, height), BG)
    draw = ImageDraw.Draw(img)

    y = 30
    winners = [p for p in players if p.get("won")]
    if winners:
        label = "Split pot" if len(winners) > 1 else (winners[0].get("name") or "Winner")
        title = f"{label} wins"
        tw = draw.textlength(title, font=title_f)
        draw.text((cx, y + 22), title, font=title_f, fill=GOLD, anchor="mm")
        _draw_star(draw, cx - tw / 2 - 24, y + 22, 16, GOLD)
        if winning_hand:
            draw.text((cx, y + 66), winning_hand, font=name_f, fill=GOLD_SOFT, anchor="mm")
    y += 100

    def draw_player(p: dict) -> None:
        nonlocal y
        won = bool(p.get("won"))
        has_desc = bool(p.get("hand_description"))
        block_h = 14 + 30 + CH + (24 if has_desc else 8) + 8
        draw.rounded_rectangle(
            [40, y, W - 40, y + block_h],
            radius=14,
            fill=WIN_BG if won else PANEL,
            outline=WIN_OUTLINE if won else PANEL_OUTLINE,
            width=2,
        )
        name = p.get("name") or "Player"
        draw.text((60, y + 12), name, font=name_f, fill=GOLD if won else WHITE)
        if won:
            nw = draw.textlength(name, font=name_f)
            _draw_star(draw, 60 + nw + 20, y + 12 + 14, 11, GOLD)
        if has_desc:
            draw.text((W - 60, y + 16), p["hand_description"], font=small_f, fill=MUTED, anchor="ra")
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
        draw.text((cx, y + 14), f"Pot {_money(pot, currency)}", font=name_f, fill=WHITE, anchor="mm")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
