"""What every picture the API draws has in common: cloth, foil, chips, cards and lettering,
the same as the web draws them in `web/lib`. The files in `assets` come from there too
(`npm run pictures`).
"""
import io
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont, features

from app.services.palette import ChipLook, Cloth

ASSETS = Path(__file__).parent.parent / "assets"

IVORY = "#f6f3ea"
QUIET = "#f6f3eacc"
INK = "#2b1c02"  # lettering on gold foil
SHADE = "#00000040"  # a darker place on the cloth

_FOIL = [(0, "#f8e7ae"), (0.34, "#e8c45c"), (0.58, "#cf9b2f"), (0.78, "#f1d583"), (1, "#c08d28")]
_CARD = "#fffdf6"
_SUITS = {
    "S": ("spades", "#17181d"),
    "H": ("hearts", "#d3202f"),
    "D": ("diamonds", "#d3202f"),
    "C": ("clubs", "#17181d"),
}

_SYMBOLS = {"ILS": "₪", "USD": "$", "EUR": "€", "GBP": "£"}

# Rubik is the web's font. The others are for names in a script it doesn't have.
_BOLD = [
    ASSETS / "fonts/Rubik-Bold.ttf",
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    Path("C:/Windows/Fonts/arialbd.ttf"),
]
_MEDIUM = [
    ASSETS / "fonts/Rubik-Medium.ttf",
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    Path("C:/Windows/Fonts/arial.ttf"),
]

# English word order, even when a sentence starts with a Hebrew name: "דנה won", not
# "won דנה". Only the raqm text engine reorders words, or knows this option.
LTR = {"direction": "ltr"} if features.check("raqm") else {}


def format_money(minor: int, currency: str) -> str:
    """"₪1,240", or "₪12.50" when it isn't a whole amount."""
    digits = 2 if minor % 100 else 0
    symbol = _SYMBOLS.get(currency, f"{currency} ")
    return f"{'−' if minor < 0 else ''}{symbol}{abs(minor) / 100:,.{digits}f}"


class Picture:
    """A picture on the cloth of a table.

    Sizes are in units of three pixels, so a picture 360 wide has the measures of a phone.
    It is drawn twice as large and scaled down at the end, for smooth edges.
    """

    _PIXELS = 3
    _SCALE = 2 * _PIXELS

    def __init__(self, width: int, height: float, cloth: Cloth) -> None:
        background = _weave(width * self._PIXELS, round(height) * self._PIXELS, cloth)
        self._image = background.resize(
            (background.width * 2, background.height * 2), Image.Resampling.NEAREST
        )
        self._draw = ImageDraw.Draw(self._image, "RGBA")  # colors can let the cloth through

    def png(self) -> bytes:
        out = io.BytesIO()
        self._image.reduce(2).save(out, format="PNG")
        return out.getvalue()

    def _box(self, x: float, y: float, width: float, height: float) -> tuple[int, ...]:
        """The pixels, the last ones included, as ImageDraw wants them."""
        s = self._SCALE
        return round(x * s), round(y * s), round((x + width) * s) - 1, round((y + height) * s) - 1

    def panel(
        self,
        x: float,
        y: float,
        width: float,
        height: float,
        radius: float,
        fill: str = SHADE,
        *,
        corners: tuple[bool, bool, bool, bool] | None = None,
    ) -> None:
        """`corners`: which of them are round, clockwise from the top left; normally all."""
        self._draw.rounded_rectangle(
            self._box(x, y, width, height), radius=radius * self._SCALE, fill=fill, corners=corners
        )

    def foil(self, x: float, y: float, width: float, height: float, radius: float) -> None:
        """Gold, for a winner."""
        self._shadow(x + 14, y + 28, width - 28, height - 28, radius, blur=34, color="#d9a53688")
        left, top, right, bottom = self._box(x, y, width, height)
        size = (right - left + 1, bottom - top + 1)
        shape = Image.new("L", size, 0)
        ImageDraw.Draw(shape).rounded_rectangle(
            (0, 0, size[0] - 1, size[1] - 1), radius=radius * self._SCALE, fill=255
        )
        self._image.paste(_foil(*size), (left, top), shape)

    def chip(self, x: float, y: float, size: float, letter: str, look: ChipLook) -> None:
        """A player's clay chip."""
        self._shadow(x, y + 2, size, size, size / 2, blur=4, color="#00000077")
        unit = size / 100
        self._disc(x, y, size, 50, look.clay)
        for spot in range(6):
            self._draw.arc(
                self._box(x + unit, y + unit, 98 * unit, 98 * unit),
                start=60 * spot - 15,
                end=60 * spot + 15,
                fill=look.spots,
                width=round(15 * unit * self._SCALE),
            )
        self._disc(x, y, size, 34, look.clay)
        self._disc(x, y, size, 34, "#ffffff73")
        self._disc(x, y, size, 32, look.clay)
        self.text(x + size / 2, y + 64.7 * unit, letter, 42 * unit, bold=True, anchor="ms",
                  fill="#ffffff")

    def _disc(self, x: float, y: float, size: float, radius: float, fill: str) -> None:
        """A circle in the middle of a chip, of which 50 is the whole radius."""
        inset = (50 - radius) * size / 100
        self._draw.ellipse(
            self._box(x + inset, y + inset, size - 2 * inset, size - 2 * inset), fill=fill
        )

    def card(self, x: float, y: float, width: float, code: str) -> None:
        """A playing card, 7 high for every 5 it is wide."""
        height, radius, unit = width * 1.4, width * 0.12, width / 50
        self._shadow(x, y + 1, width, height, radius, blur=3, color="#00000088")
        self.panel(x, y, width, height, radius, _CARD)
        rank, suit = code[:-1].upper(), code[-1:].upper()
        if suit not in _SUITS:
            return
        name, color = _SUITS[suit]
        at = x + 5 * unit
        for char in rank:  # "10" is set tighter, to be as wide as the others
            at += self.text(at, y + 27 * unit, char, 28 * unit, bold=True, fill=color) - 2.5 * unit
        side = round(33.6 * unit * self._SCALE)
        self._image.paste(
            color,
            self._box(x + 14 * unit, y + 33 * unit, 0, 0)[:2],
            _asset(name).getchannel("A").resize((side, side), Image.Resampling.LANCZOS),
        )

    def logo(self, x: float, y: float, size: float) -> None:
        side = round(size * self._SCALE)
        logo = _asset("logo").resize((side, side), Image.Resampling.LANCZOS)
        self._image.paste(logo, self._box(x, y, 0, 0)[:2], logo)

    def text(
        self,
        x: float,
        y: float,
        text: str,
        size: float,
        *,
        bold: bool = False,
        fill: str = IVORY,
        anchor: str = "ls",
        max_width: float | None = None,
    ) -> float:
        """Writes on the line `y`, to the right of `x` unless the anchor says otherwise.
        Text wider than `max_width` ends in "…". Returns how wide it became."""
        s = self._SCALE
        font, text = _lettering(text, round(size * s), bold)
        if max_width is not None and font.getlength(text, **LTR) > max_width * s:
            while text and font.getlength(f"{text}…", **LTR) > max_width * s:
                text = text[:-1]
            text = f"{text.rstrip()}…"
        self._draw.text((x * s, y * s), text, font=font, fill=fill, anchor=anchor, **LTR)
        return font.getlength(text, **LTR) / s

    @classmethod
    def measure(cls, text: str, size: float, *, bold: bool = False) -> float:
        font, text = _lettering(text, round(size * cls._SCALE), bold)
        return font.getlength(text, **LTR) / cls._SCALE

    def _shadow(
        self, x: float, y: float, width: float, height: float, radius: float, *, blur: float,
        color: str,
    ) -> None:
        """Soft, like `box-shadow` on the web."""
        *rgb, alpha = ImageColor.getcolor(color, "RGBA")
        left, top, right, bottom = self._box(x - blur, y - blur, width + 2 * blur, height + 2 * blur)
        edge = round(blur * self._SCALE)
        size = (right - left + 1, bottom - top + 1)
        shape = Image.new("L", size, 0)
        ImageDraw.Draw(shape).rounded_rectangle(
            (edge, edge, size[0] - edge - 1, size[1] - edge - 1),
            radius=radius * self._SCALE,
            fill=alpha,
        )
        soft = shape.filter(ImageFilter.GaussianBlur(blur * self._SCALE / 2))
        self._image.paste(tuple(rgb), (left, top), soft)


@lru_cache
def _asset(name: str) -> Image.Image:
    with Image.open(ASSETS / f"{name}.png") as image:
        return image.convert("RGBA")


def _weave(width: int, height: int, cloth: Cloth) -> Image.Image:
    """Cloth with the lamp above it, and the four suits woven in."""
    # Pillow draws a circle of light in 256 x 256. This stretches its lower half to 120%
    # of the width and 130% of the height, as the web does.
    half = 128 / 1.2 / 2
    dusk = Image.radial_gradient("L").resize(
        (width, height), Image.Resampling.BICUBIC, box=(128 - half, 128, 128 + half, 128 + 128 / 1.3)
    )
    image = Image.composite(
        Image.new("RGB", dusk.size, cloth.dark), Image.new("RGB", dusk.size, cloth.light), dusk
    )

    unit = width / 360
    tile = Image.new("L", (round(48 * unit),) * 2, 0)
    side = round(16 * unit)
    for name, x, y in (("spades", 4, 4), ("diamonds", 28, 4), ("clubs", 4, 28), ("hearts", 28, 28)):
        suit = _asset(name).getchannel("A").resize((side, side), Image.Resampling.LANCZOS)
        tile.paste(14, (round(x * unit), round(y * unit)), suit)  # barely there
    pattern = Image.new("L", image.size, 0)
    for x in range(0, width, tile.width):
        for y in range(0, height, tile.height):
            pattern.paste(tile, (x, y))
    image.paste("#ffffff", (0, 0), pattern)
    return image


def _foil(width: int, height: int) -> Image.Image:
    """`linear-gradient(105deg, …)`: a strip of gold, laid over the box at an angle."""
    length = 512
    strip = Image.new("RGB", (length, 3))
    for (start, light), (end, dark) in zip(_FOIL, _FOIL[1:], strict=False):
        first, last = round(start * (length - 1)), round(end * (length - 1))
        a, b = ImageColor.getrgb(light), ImageColor.getrgb(dark)
        for x in range(first, last + 1):
            t = (x - first) / (last - first)
            color = tuple(round(p + (q - p) * t) for p, q in zip(a, b, strict=True))
            strip.paste(color, (x, 0, x + 1, 3))
    across, down = 0.9659, 0.2588  # sine and minus cosine of 105 degrees
    per_pixel = (length - 1) / (across * width + down * height)
    return strip.transform(
        (width, height),
        Image.Transform.AFFINE,
        (across * per_pixel, down * per_pixel, 0, 0, 0, 1.5),
        resample=Image.Resampling.BILINEAR,
    )


@lru_cache(maxsize=128)
def _font(path: Path, size: int) -> ImageFont.FreeTypeFont | None:
    try:
        return ImageFont.truetype(path, size)
    except OSError:  # not on this computer
        return None


def _lettering(text: str, size: int, bold: bool) -> tuple[ImageFont.FreeTypeFont, str]:
    """A font that has every letter of the text. What no font has, such as an emoji, is left
    out of it."""
    paths = [path for path in (_BOLD if bold else _MEDIUM) if _font(path, size)]
    for path in paths:
        if all(_has(path, char) for char in text):
            return _font(path, size), text
    return _font(paths[0], size), "".join(c for c in text if _has(paths[0], c)).strip()


@lru_cache(maxsize=1024)
def _has(path: Path, char: str) -> bool:
    """Fonts draw the same box for every letter they don't have."""
    font = _font(path, 20)
    mask, box = font.getmask(char), font.getmask("\uffff")
    return mask.size != box.size or bytes(mask) != bytes(box)
