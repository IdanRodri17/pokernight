import { expect, it } from "vitest";

import { cardName, parseCard } from "@/lib/cards";

it("reads a card", () => {
  expect(parseCard("10C")).toEqual({ rank: "10", suit: "C" });
  expect(parseCard("as")).toEqual({ rank: "A", suit: "S" });
});

it("says a card's name", () => {
  expect(cardName("10C")).toBe("10 of clubs");
  expect(cardName("?")).toBe("Unknown card");
});

it.each(["", "S", "1S", "AX", "11S", "KConstructor"])("knows %j is not a card", (code) => {
  expect(parseCard(code)).toBeNull();
});
