"""Everyone is a clay chip and every table has its own cloth, in the same colors as on the
web: this is `web/lib/palette.ts` in Python. `tests/test_palette.py` compares the two.
"""
from collections.abc import Iterable
from typing import NamedTuple

_IVORY = "#fbf8ef"


class ChipLook(NamedTuple):
    clay: str
    spots: str


class Cloth(NamedTuple):
    light: str  # at the top, where the lamp hangs
    dark: str


CHIPS = [
    ChipLook("#2f6bf0", _IVORY),  # blue
    ChipLook("#e5484d", _IVORY),  # red
    ChipLook("#24905b", _IVORY),  # green
    ChipLook("#8d56dd", _IVORY),  # purple
    ChipLook("#dd6f17", _IVORY),  # orange
    ChipLook("#22242b", "#e9c45f"),  # black and gold
    ChipLook("#d94b8d", _IVORY),  # pink
    ChipLook("#128a9a", _IVORY),  # teal
]

CLOTHS = [
    Cloth("#17805f", "#0b4c39"),  # pine
    Cloth("#a52b50", "#651230"),  # wine
    Cloth("#2c5fd4", "#15307f"),  # royal
    Cloth("#7443b4", "#3b1d6b"),  # plum
    Cloth("#0f7787", "#083f4b"),  # teal
    Cloth("#a9522a", "#5e2510"),  # copper
]


def _hash(text: str) -> int:
    """FNV-1a: a small hash that spreads similar texts well."""
    h = 0x811C9DC5
    for char in text:
        h = ((h ^ ord(char)) * 0x01000193) & 0xFFFFFFFF
    return h


def chip_for(id: object) -> ChipLook:
    return CHIPS[_hash(str(id)) % len(CHIPS)]


def cloth_for(id: object) -> Cloth:
    return CLOTHS[_hash(str(id)) % len(CLOTHS)]


def chip_looks(ids: Iterable[object]) -> dict[object, ChipLook]:
    """Colors for the people at one table. Going by who joined first, each gets their own
    color, or the next free one if somebody already has it."""
    looks: dict[object, ChipLook] = {}
    free = set(CHIPS)
    for id in ids:
        at = CHIPS.index(chip_for(id))
        while CHIPS[at] not in free:
            at = (at + 1) % len(CHIPS)
        looks[id] = CHIPS[at]
        free.discard(CHIPS[at])
        if not free:  # a big table: start over
            free = set(CHIPS)
    return looks
