"""Render a shareable hand-card PNG (board + players + winner + pot).

Pure rendering (no DB): the router passes plain dicts.
"""
import io

from PIL import Image, ImageDraw

from app.services.drawing import (
    CHIP,
    CHIP_RING,
    FELT_BOTTOM,
    FELT_LABEL,
    FELT_TOP,
    FOIL_BOTTOM,
    FOIL_TEXT,
    FOIL_TOP,
    GOLD,
    GOLD_SOFT,
    LTR,
    MUTED,
    PANEL,
    PANEL_OUTLINE,
    RAIL_W,
    WHITE,
    WIN_OUTLINE,
    WIN_TINT_BOTTOM,
    WIN_TINT_TOP,
    WOOD,
    add_sheen,
    draw_star,
    fill_gradient,
    format_money,
    load_font,
)

W = 720
CW, CH, GAP = 70, 98, 12

CARD_BORDER = (205, 205, 205)
RED = (220, 38, 38)
BLACK = (24, 24, 24)
SUITS = {"S": "♠", "H": "♥", "D": "♦", "C": "♣"}
GAME_LABELS = {"omaha": "OMAHA", "omaha5": "OMAHA 5", "omaha6": "OMAHA 6"}  # Hold'em goes unsaid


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
    game_type: str = "holdem",
) -> bytes:
    """players: [{name, hole_cards, won, hand_description}]. Returns PNG bytes."""
    rank_f, suit_f = load_font(20), load_font(34)
    title_f, name_f, small_f, label_f = load_font(38), load_font(26), load_font(18), load_font(16)
    cx = W // 2

    per_player = 195
    height = 30 + 120 + len(players) * per_player + (26 + CH + 16) + 70 + 30
    # Wood rail with an inset felt panel (top-lit gradient).
    img = Image.new("RGB", (W, height), WOOD)
    fill_gradient(img, (RAIL_W, RAIL_W, W - RAIL_W, height - RAIL_W), FELT_TOP, FELT_BOTTOM, radius=26)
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
        fill_gradient(img, (bx0, y, bx0 + bw, y + banner_h), FOIL_TOP, FOIL_BOTTOM, radius=18, horizontal=True)
        add_sheen(img, (bx0, y, bx0 + bw, y + banner_h // 2), radius=18)
        ty = y + (32 if winning_hand else banner_h // 2)
        draw.text((cx + 14, ty), title, font=title_f, fill=FOIL_TEXT, anchor="mm", **LTR)
        draw_star(draw, cx - tw / 2 - 6, ty, 15, FOIL_TEXT)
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
            fill_gradient(img, (40, y, W - 40, y + block_h), WIN_TINT_TOP, WIN_TINT_BOTTOM, radius=14)
            draw.rounded_rectangle([40, y, W - 40, y + block_h], radius=14, outline=WIN_OUTLINE, width=2)
        else:
            draw.rounded_rectangle(
                [40, y, W - 40, y + block_h], radius=14, fill=PANEL, outline=PANEL_OUTLINE, width=2
            )
        name = p.get("name") or "Player"
        draw.text((60, y + 12), name, font=name_f, fill=GOLD if won else WHITE)
        if won:
            nw = draw.textlength(name, font=name_f)
            draw_star(draw, 60 + nw + 20, y + 12 + 14, 11, GOLD)
        if has_desc:
            draw.text(
                (W - 60, y + 16), p["hand_description"], font=small_f,
                fill=GOLD_SOFT if won else MUTED, anchor="ra",
            )
        _draw_cards(draw, p.get("hole_cards") or [], cx, y + 14 + 30, rank_f, suit_f)
        y += block_h + 14

    if players:
        draw_player(players[0])

    heading = " · ".join(filter(None, [GAME_LABELS.get(game_type), "COMMUNITY"]))
    draw.text((cx, y + 4), heading, font=label_f, fill=FELT_LABEL, anchor="mm")
    _draw_cards(draw, board, cx, y + 22, rank_f, suit_f)
    y += 22 + CH + 16

    for p in players[1:]:
        draw_player(p)

    if pot is not None:
        text = f"Pot {format_money(pot, currency)}"
        tw = draw.textlength(text, font=name_f)
        draw.text((cx, y + 18), text, font=name_f, fill=GOLD, anchor="mm")
        chip_x = cx - tw / 2 - 22
        draw.ellipse([chip_x - 11, y + 7, chip_x + 11, y + 29], fill=CHIP, outline=CHIP_RING, width=3)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
