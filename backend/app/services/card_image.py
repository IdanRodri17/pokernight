"""A hand as a picture to share: the showdown as the app shows it, with the winner on top.

Pure rendering (no DB): the router passes everything it needs.
"""
import re
import uuid
from collections.abc import Callable
from dataclasses import dataclass

from app.services.drawing import INK, IVORY, QUIET, Picture, format_money
from app.services.palette import CHIPS, ChipLook, Cloth, chip_for

WIDTH = 360
MARGIN = 20
GAP = 16
INSIDE = WIDTH - 2 * MARGIN

SEAT_CARD = 48
BOARD_CARD = (INSIDE - 4 * 8) / 5

# Hold'em goes without saying.
GAME_NAMES = {"omaha": "Omaha", "omaha5": "5-card Omaha", "omaha6": "6-card Omaha"}

# How high a part of the picture is, and what draws it from a certain height down.
Part = tuple[float, Callable[[Picture, float], None]]


@dataclass(frozen=True)
class Seat:
    name: str
    cards: list[str]
    won: bool = False
    made: str | None = None  # e.g. "Two Pair"
    user_id: uuid.UUID | None = None


def render_hand(
    board: list[str],
    seats: list[Seat],
    pot: int | None,
    currency: str,
    *,
    game: str = "holdem",
    cloth: Cloth,
    looks: dict[uuid.UUID, ChipLook] | None = None,
    place: str | None = None,
    beat: tuple[str, str] | None = None,
) -> bytes:
    """`looks` are the colors of the people at this table, `place` is where it was played,
    and `beat` says who should have won, e.g. ("Idan", "was 95% to win on the turn")."""
    seats = sorted(seats, key=lambda seat: not seat.won)
    players = [_seat(seat, looks or {}) for seat in seats]
    parts = [
        _title(seats, " · ".join(filter(None, [GAME_NAMES.get(game), place]))),
        *players[:1],
        *_board(board, pot, currency),
        *players[1:],
        *([_beat(*beat)] if beat else []),
        _signature(),
    ]
    height = MARGIN + sum(part + GAP for part, _ in parts)
    picture = Picture(WIDTH, height, cloth)
    y = MARGIN
    for part, draw in parts:
        draw(picture, y)
        y += part + GAP
    return picture.png()


def _title(seats: list[Seat], subtitle: str) -> Part:
    winners = [seat.name for seat in seats if seat.won]
    if len(winners) > 1:
        title = "Split pot"
    else:
        title = f"{winners[0]} won" if winners else "A hand of poker"

    def draw(picture: Picture, y: float) -> None:
        centered = {"anchor": "ms", "max_width": INSIDE}
        picture.text(WIDTH / 2, y + 28, title, 30, bold=True, **centered)
        if subtitle:
            picture.text(WIDTH / 2, y + 52, subtitle, 15, fill=QUIET, **centered)

    return (56 if subtitle else 34), draw


def _seat(seat: Seat, looks: dict[uuid.UUID, ChipLook]) -> Part:
    count = len(seat.cards)
    below = count > 3  # Omaha's cards get a line of their own, under the name
    card = min(SEAT_CARD, (INSIDE - 28 + 6) / count - 6) if below else SEAT_CARD
    line = 44 if below else card * 1.4  # the height of the line with the name
    height = 12 + line + (10 + card * 1.4 if below else 0) + 12
    # Nobody said who "Player 2" was, so they carry the number of their seat.
    number = re.fullmatch(r"Player (\d+)", seat.name)
    if number:
        letter, look = number[1], CHIPS[(int(number[1]) - 1) % len(CHIPS)]
    else:
        letter = seat.name.strip()[:1].upper()
        look = looks.get(seat.user_id) or chip_for(seat.user_id or seat.name)

    def draw(picture: Picture, y: float) -> None:
        (picture.foil if seat.won else picture.panel)(MARGIN, y, INSIDE, height, 24)
        ink = INK if seat.won else IVORY
        middle = y + 12 + line / 2
        left, right = MARGIN + 14, WIDTH - MARGIN - 14
        picture.chip(left, middle - 22, 44, letter, look)

        cards = count * (card + 6)
        start, top = (left, y + 12 + line + 10) if below else (right - cards + 6, y + 12)
        for i, code in enumerate(seat.cards):
            picture.card(start + i * (card + 6), top, card, code)
        if not seat.cards:
            cards = picture.text(right, middle + 5, "Didn't show", 14, fill=ink, anchor="rs") + 6

        left += 44 + 12
        room = {"fill": ink, "max_width": right - left - (0 if below else cards + 6)}
        picture.text(left, middle + (-2 if seat.made else 6), seat.name, 17, bold=True, **room)
        if seat.made:
            picture.text(left, middle + 17, seat.made, 14, **room)

    return height, draw


def _board(cards: list[str], pot: int | None, currency: str) -> list[Part]:
    card_height = BOARD_CARD * 1.4

    def draw_cards(picture: Picture, y: float) -> None:
        left = (WIDTH - len(cards) * (BOARD_CARD + 8) + 8) / 2
        for i, card in enumerate(cards):
            picture.card(left + i * (BOARD_CARD + 8), y, BOARD_CARD, card)

    def draw_pot(picture: Picture, y: float) -> None:
        amount, rest = format_money(pot or 0, currency), " in the pot"
        bold = picture.measure(amount, 15, bold=True)
        width = bold + picture.measure(rest, 15)
        left = (WIDTH - width) / 2
        picture.panel(left - 16, y - 4, width + 32, 34, 17)
        picture.text(left, y + 18, amount, 15, bold=True)
        picture.text(left + bold, y + 18, rest, 15)

    return [
        *([(card_height, draw_cards)] if cards else []),
        *([(30, draw_pot)] if pot is not None else []),
    ]


def _beat(name: str, story: str) -> Part:
    def draw(picture: Picture, y: float) -> None:
        rest = picture.measure(f" {story}", 15)
        room = INSIDE - rest  # a long name is cut, never the number
        left = (WIDTH - min(picture.measure(name, 15, bold=True), room) - rest) / 2
        left += picture.text(left, y + 15, name, 15, bold=True, max_width=room)
        picture.text(left, y + 15, f" {story}", 15)

    return 20, draw


def _signature() -> Part:
    def draw(picture: Picture, y: float) -> None:
        name = "PokerNight"
        width = 24 + 8 + picture.measure(name, 16, bold=True)
        left = (WIDTH - width) / 2
        picture.logo(left, y + 4, 24)
        picture.text(left + 32, y + 22, name, 16, bold=True)

    return 32, draw
