import { describe, expect, it } from "vitest";

import { equityNeeded, maxPlayers, oddsPath, percent, slotAfter } from "./odds";

const table = (board: string, ...hands: string[]) => ({
  board: board ? board.split(" ") : [],
  hands: hands.map((h) => (h ? h.split(" ") : [])),
});

describe("oddsPath", () => {
  it("asks once every hand is either complete or unknown", () => {
    expect(oddsPath("holdem", 2, table("", "AS KD", ""))).toBe(
      "/odds?game=holdem&board=&hand=AS%2CKD&hand=",
    );
  });

  it("waits while a hand or the flop is half entered", () => {
    expect(oddsPath("holdem", 2, table("", "", ""))).toBeNull();
    expect(oddsPath("holdem", 2, table("", "AS", ""))).toBeNull();
    expect(oddsPath("holdem", 2, table("2H 7H", "AS KD", ""))).toBeNull();
    expect(oddsPath("omaha", 4, table("", "AS KD", ""))).toBeNull();
  });
});

describe("slotAfter", () => {
  it("stays on a hand until it is complete", () => {
    expect(slotAfter(table("", "AS", ""), 2, 0)).toEqual({ row: 0, index: 1 });
    expect(slotAfter(table("", "AS KD", ""), 2, 0)).toBeNull();
  });

  it("stops after the flop, the turn and the river", () => {
    expect(slotAfter(table("2H 7H", "AS KD"), 2, "board")).toEqual({ row: "board", index: 2 });
    for (const board of ["2H 7H 9C", "2H 7H 9C 3S", "2H 7H 9C 3S 5H"]) {
      expect(slotAfter(table(board, "AS KD"), 2, "board")).toBeNull();
    }
  });
});

it("never shows a real chance as impossible or certain", () => {
  expect([0, 0.002, 0.541, 0.998, 1].map(percent)).toEqual(["0%", "<1%", "54%", ">99%", "100%"]);
});

it("works out the price of a call", () => {
  expect(equityNeeded(150, 50)).toBe(0.25);
  expect(equityNeeded(0, 50)).toBeNull();
  expect(equityNeeded(100, 0)).toBeNull();
});

it("doesn't seat more players than a deck can serve", () => {
  expect([2, 4, 5, 6].map(maxPlayers)).toEqual([10, 10, 9, 7]);
});
