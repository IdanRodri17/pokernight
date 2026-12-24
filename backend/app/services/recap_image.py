"""The year in review as a picture to share, on the cloth of the player's usual table.

Pure rendering (no DB): the router passes everything it needs.
"""
import calendar
import uuid

from app.services.drawing import INK, IVORY, QUIET, Picture, format_money
from app.services.palette import CLOTHS, chip_for, cloth_for
from app.services.recap import Recap

WIDTH, HEIGHT = 360, 450  # 4:5, which chats and feeds show without cropping
MARGIN = 24
INSIDE = WIDTH - 2 * MARGIN
MIDDLE = WIDTH / 2


def render_recap(
    recap: Recap, user_id: uuid.UUID, name: str, currency: str, *, amounts: bool
) -> bytes:
    """For a year with at least one game. Without `amounts` there is no sum of money on
    it, to share with anyone."""
    group_id = recap.usual_table[0]
    picture = Picture(WIDTH, HEIGHT, cloth_for(group_id) if group_id else CLOTHS[0])

    picture.chip(MARGIN, 22, 52, name.strip()[:1].upper(), chip_for(user_id))
    right = {"max_width": INSIDE - 52 - 14}
    picture.text(MARGIN + 66, 42, name, 17, fill=QUIET, **right)
    picture.text(MARGIN + 66, 69, f"{recap.year} in poker", 26, bold=True, **right)

    _result(picture, 92, recap, currency if amounts else None)
    facts = _facts(recap, currency if amounts else None)
    for i, (label, value) in enumerate(facts):
        x, y = MARGIN + (i % 2) * (INSIDE / 2 + 6), 216 + (i // 2) * 46
        room = {"max_width": INSIDE / 2 - 6}
        picture.text(x, y, label, 13, fill=QUIET, **room)
        picture.text(x, y + 19, value, 17, bold=True, **room)
    below = 214 + 46 * ((len(facts) + 1) // 2)
    _months(picture, below, 380 - below, recap)

    signature = "PokerNight"
    left = (WIDTH - 22 - 7 - picture.measure(signature, 15, bold=True)) / 2
    picture.logo(left, 414, 22)
    picture.text(left + 29, 430, signature, 15, bold=True)
    return picture.png()


def _result(picture: Picture, y: float, recap: Recap, currency: str | None) -> None:
    """The headline, on gold foil if the year was won."""
    height = 98
    won = recap.net > 0
    (picture.foil if won else picture.panel)(MARGIN - 4, y, INSIDE + 8, height, 26)
    ink = INK if won else IVORY
    games = f"{recap.games} {'game' if recap.games == 1 else 'games'}"
    wins = f"{recap.wins or 'none'} won"
    big, small = (_signed(recap.net, currency), f"in {games}, {wins}") if currency else (games, wins)
    size = min(54, 54 * (INSIDE - 24) / picture.measure(big, 54, bold=True))
    picture.text(MIDDLE, y + 44 + size / 6, big, size, bold=True, fill=ink, anchor="ms")
    picture.text(MIDDLE, y + 83, small, 16, fill=ink, anchor="ms")


def _facts(recap: Recap, currency: str | None) -> list[tuple[str, str]]:
    """Up to four. Whoever never won doesn't need to read it three times."""
    facts = []
    if currency and recap.best_night:
        facts.append(("Best night", _signed(recap.best_night.net, currency)))
    elif recap.best_night:
        played = [month for month in range(12) if recap.months[month].games]
        best = max(played, key=lambda month: recap.months[month].net)
        facts.append(("Best month", calendar.month_name[best + 1]))
    if recap.best_run > 1:
        facts.append(("Best run", f"{recap.best_run} wins in a row"))
    facts.append(("Usual table", recap.usual_table[1]))
    if recap.wins:
        facts.append(("Games won", f"{round(100 * recap.wins / recap.games)}%"))
    return facts


def _months(picture: Picture, top: float, height: float, recap: Recap) -> None:
    """Twelve bars, up for a winning month and down for a losing one. On cloth they are
    ivory: red and green can't be read there."""
    nets = [month.net for month in recap.months]
    high, low = max(0, *nets), min(0, *nets)
    scale = height / ((high - low) or 1)
    zero = top + high * scale if high or low else top + height
    step = INSIDE / 12
    for i, net in enumerate(nets):
        middle = MARGIN + (i + 0.5) * step
        size = max(abs(net) * scale, 2)  # even a tiny result shows
        if net > 0:
            picture.panel(
                middle - 8, zero - size, 16, size, min(4, size / 2), IVORY,
                corners=(True, True, False, False),
            )
        elif net < 0:
            picture.panel(
                middle - 8, zero, 16, size, min(4, size / 2), "#f6f3ea80",
                corners=(False, False, True, True),
            )
        month = calendar.month_abbr[i + 1][0]
        picture.text(middle, top + height + 17, month, 12, fill=QUIET, anchor="ms")
    picture.panel(MARGIN, zero - 0.5, INSIDE, 1, 0, QUIET)


def _signed(minor: int, currency: str) -> str:
    return f"{'+' if minor > 0 else ''}{format_money(minor, currency)}"
