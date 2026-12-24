import { describe, expect, it } from "vitest";

import { CHIPS, CLOTHS, chipFor, chipLooks, clothFor } from "@/lib/palette";

const ids = Array.from({ length: 40 }, (_, i) => `player-${i}`);

describe("chipLooks", () => {
  it("gives everyone at a table of eight a different color", () => {
    const looks = chipLooks(ids.slice(0, CHIPS.length));
    expect(new Set(looks.values()).size).toBe(CHIPS.length);
  });

  it("keeps everyone's color when more people join", () => {
    const before = chipLooks(ids.slice(0, 5));
    const after = chipLooks(ids.slice(0, 20));
    for (const [id, look] of before) expect(after.get(id)).toBe(look);
  });

  it("shares the colors out evenly at a bigger table", () => {
    const used = [...chipLooks(ids.slice(0, 16)).values()];
    for (const look of CHIPS) expect(used.filter((l) => l === look)).toHaveLength(2);
  });

  it("gives the first player the color they have everywhere else", () => {
    expect(chipLooks(["idan", "dana"]).get("idan")).toBe(chipFor("idan"));
  });
});

it("picks the same colors as the API, which draws them into pictures", () => {
  const id = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b"; // also in backend/tests/test_palette.py
  expect(chipFor(id)).toBe(CHIPS[5]);
  expect(clothFor(id)).toBe(CLOTHS[3]);
});

describe("clothFor", () => {
  it("is always the same for a table, and different between tables", () => {
    expect(clothFor("thursday")).toBe(clothFor("thursday"));
    expect(new Set(ids.map(clothFor)).size).toBe(CLOTHS.length);
  });
});
