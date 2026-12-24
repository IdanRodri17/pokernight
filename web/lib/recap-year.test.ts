import { expect, test } from "vitest";

import { isRecapSeason, recapYear } from "./recap-year";

test("January looks back at the year that just ended", () => {
  expect(recapYear(new Date(2026, 11, 31))).toBe(2026);
  expect(recapYear(new Date(2027, 0, 1))).toBe(2026);
  expect(recapYear(new Date(2027, 1, 1))).toBe(2027);
});

test("the season is December and January", () => {
  const season = Array.from({ length: 12 }, (_, m) => isRecapSeason(new Date(2026, m, 15)));
  expect(season.flatMap((on, m) => (on ? [m + 1] : []))).toEqual([1, 12]);
});
