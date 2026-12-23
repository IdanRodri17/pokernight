"""What every image the app renders has in common: palette, fonts, felt and foil.

Colours match the web app's `lib/felt.ts`. A TrueType font is loaded from common
Linux and Windows paths (DejaVu Sans ships in the Docker image), falling back to
Pillow's own so rendering never fails for want of a font.
"""
import math

from PIL import Image, ImageChops, ImageDraw, ImageFont, features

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
MUTED = (163, 163, 163)
GOLD = (253, 224, 99)
GOLD_SOFT = (252, 211, 77)
FELT_LABEL = (110, 231, 183)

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


def load_font(size: int) -> ImageFont.ImageFont:
    for path in _FONT_PATHS:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def fill_gradient(img, box, top, bottom, radius=0, horizontal=False) -> None:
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


def add_sheen(img, box, radius=16, alpha=120) -> None:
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


def draw_star(draw, cx: float, cy: float, r: float, fill) -> None:
    """A 5-point gold star (winner marker) — drawn, not a font glyph, so it
    renders regardless of which font is available."""
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.42
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=fill)


def format_money(minor: int, currency: str) -> str:
    sym = CURRENCY.get(currency, f"{currency} ")
    return f"{'-' if minor < 0 else ''}{sym}{abs(minor) / 100:.2f}"
