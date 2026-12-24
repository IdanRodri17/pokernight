import { expect, test } from "vitest";

import { SPLITS, ordinal, prizes, usualPlaces } from "./prizes";

test("the usual split of 800", () => {
  expect(prizes(80000, SPLITS[3])).toEqual([40000, 24000, 16000]);
  expect(prizes(80000, SPLITS[2])).toEqual([52000, 28000]);
});

test("whole amounts, and what is left over goes to the winner", () => {
  expect(prizes(33300, SPLITS[3])).toEqual([16600, 10000, 6700]);
  expect(prizes(10001, SPLITS[3])).toEqual([5001, 3000, 2000]);
});

test("every pot is given out to the last cent", () => {
  for (const percents of Object.values(SPLITS)) {
    expect(percents.reduce((a, b) => a + b)).toBe(100);
    for (let pot = 1; pot < 5000; pot += 7) {
      const amounts = prizes(pot, percents);
      expect(amounts.reduce((a, b) => a + b)).toBe(pot);
      expect(Math.min(...amounts)).toBeGreaterThanOrEqual(0);
    }
  }
});

test("about a third of the players win something", () => {
  expect([2, 4, 6, 8, 11, 30].map(usualPlaces)).toEqual([1, 1, 2, 3, 4, 4]);
});

test("places have names", () => {
  expect([1, 2, 3, 4, 11, 12, 21, 22].map(ordinal)).toEqual([
    "1st",
    "2nd",
    "3rd",
    "4th",
    "11th",
    "12th",
    "21st",
    "22nd",
  ]);
});
