"""The API paints chips and tables in the same colors as the web."""
import re
from pathlib import Path

import pytest

from app.services.palette import CHIPS, CLOTHS, chip_for, chip_looks, cloth_for

WEB = Path(__file__).parents[2] / "web/lib/palette.ts"


@pytest.mark.skipif(not WEB.exists(), reason="only the API is here")
def test_the_web_has_the_same_colors():
    code = WEB.read_text(encoding="utf-8")
    clays = re.findall(r'clay: "(#\w+)"', code)
    cloths = re.findall(r'cloth\("(#\w+)", "(#\w+)"', code)
    assert [look.clay for look in CHIPS] == clays
    assert [tuple(cloth) for cloth in CLOTHS] == cloths


def test_an_id_picks_the_same_color_as_on_the_web():
    id = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b"  # also in web/lib/palette.test.ts
    assert chip_for(id) == CHIPS[5]
    assert cloth_for(id) == CLOTHS[3]


def test_people_at_one_table_look_different():
    looks = chip_looks([f"player-{i}" for i in range(12)])
    first = list(looks.values())[: len(CHIPS)]
    assert set(first) == set(CHIPS)
    # Who joins later changes nobody's color.
    assert chip_looks([f"player-{i}" for i in range(3)]) == dict(list(looks.items())[:3])
