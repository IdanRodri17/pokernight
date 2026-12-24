import { describe, expect, it } from "vitest";

import { type Player, inSeatOrder, quickAmounts } from "./night";

const player = (...amounts: number[]) =>
  ({ buy_ins: amounts.map((amount, i) => ({ id: `${i}`, amount })) }) as Player;

describe("quickAmounts", () => {
  it("starts with common amounts", () => {
    expect(quickAmounts({ currency: "ILS", players: [] })).toEqual({
      amounts: [5000, 10000, 20000],
      usual: 10000,
    });
    expect(quickAmounts({ currency: "USD", players: [] }).amounts).toEqual([2000, 5000, 10000]);
  });

  it("then offers what this table plays", () => {
    const players = [player(3000, 3000), player(3000), player(6000)];
    expect(quickAmounts({ currency: "ILS", players })).toEqual({
      amounts: [3000, 5000, 6000],
      usual: 3000,
    });
  });

  it("keeps the three most used", () => {
    const players = [player(100, 200, 300, 400), player(400, 300, 200)];
    expect(quickAmounts({ currency: "ILS", players }).amounts).toEqual([200, 300, 400]);
  });
});

it("keeps everybody in their seat, with whoever left the table last", () => {
  const people = ["dana", "gone", "omer"].map((user_id) => ({ user_id, display_name: user_id }));
  const members = ["omer", "dana"].map((user_id) => ({
    user_id,
    display_name: user_id,
    role: "member",
    is_guest: false,
  }));
  expect(inSeatOrder(people, members).map((p) => p.user_id)).toEqual(["omer", "dana", "gone"]);
});
