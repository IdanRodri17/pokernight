import { describe, expect, it } from "vitest";

import { equityNeeded, oddsPath, percent } from "./odds";

const table = (board: string, ...hands: string[]) => ({
  board: board ? board.split(" ") : [],
  hands: hands.map((h) => (h ? h.split(" ") : [])),
});

describe("oddsPath", () => {
  it("asks once every hand is either complete or unknown", () => {
    expect(oddsPath("holdem", table("", "AS KD", ""))).toBe(
      "/odds?game=holdem&board=&hand=AS%2CKD&hand=",
    );
  });

  it("waits while a hand or the flop is half entered", () => {
    expect(oddsPath("holdem", table("", "", ""))).toBeNull();
    expect(oddsPath("holdem", table("", "AS", ""))).toBeNull();
    expect(oddsPath("holdem", table("2H 7H", "AS KD", ""))).toBeNull();
    expect(oddsPath("omaha", table("", "AS KD", ""))).toBeNull();
  });
});

it("never shows a real chance as impossible or certain", () => {
  expect([0, 0.002, 0.541, 0.998, 1].map(percent)).toEqual(["0%", "<1%", "54%", ">99%", "100%"]);
});

it("works out the price of a call", () => {
  expect(equityNeeded(150, 50)).toBe(0.25);
});
