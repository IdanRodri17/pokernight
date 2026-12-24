import { describe, expect, it } from "vitest";

import {
  cardsInPlay,
  maxPlayers,
  nextSlot,
  placeCard,
  removeCard,
  type Table,
  withHoleCards,
} from "./card-slots";

const empty: Table = { board: [], hands: [[], []] };

describe("card slots", () => {
  it("fills the whole table top to bottom without the user choosing a slot", () => {
    const deck = ["AS", "KS", "2H", "3H", "4H", "5H", "6H", "QD", "JD"];
    let table = empty;
    let slot = nextSlot(table, 2, 0);
    for (const card of deck) {
      table = placeCard(table, slot!, card);
      slot = nextSlot(table, 2, slot!.row);
    }
    expect(table).toEqual({
      board: ["2H", "3H", "4H", "5H", "6H"],
      hands: [["AS", "KS"], ["QD", "JD"]],
    });
    expect(slot).toBeNull();
  });

  it("replaces a filled card and leaves the others alone", () => {
    const table = { board: ["2H", "3H", "4H"], hands: [["AS", "KS"]] };
    expect(placeCard(table, { row: "board", index: 1 }, "9C").board).toEqual(["2H", "9C", "4H"]);
    expect(removeCard(table, { row: 0, index: 0 }).hands).toEqual([["KS"]]);
    expect(table.board).toEqual(["2H", "3H", "4H"]);
  });

  it("goes back to a gap above when the rows below are full", () => {
    const table = { board: ["2H", "3H", "4H"], hands: [["AS", "KS"], ["QD", "JD"]] };
    expect(nextSlot(table, 2, 1)).toEqual({ row: "board", index: 3 });
  });

  it("waits for more hole cards in Omaha", () => {
    expect(nextSlot({ board: [], hands: [["AS", "KS"]] }, 4, 0)).toEqual({ row: 0, index: 2 });
  });

  it("keeps the first two cards of an Omaha hand when it turns out to be Hold'em", () => {
    const omaha = { board: ["2H", "3H", "4H"], hands: [["AS", "KS", "QD", "JD"], []] };
    expect(withHoleCards(omaha, 2)).toEqual({ board: ["2H", "3H", "4H"], hands: [["AS", "KS"], []] });
  });

  it("seats no more players than one deck can serve", () => {
    expect([2, 4, 5, 6].map(maxPlayers)).toEqual([10, 10, 9, 7]);
  });

  it("knows which cards can't be dealt again", () => {
    expect(cardsInPlay({ board: ["2H"], hands: [["AS"], ["KD"]] })).toEqual(
      new Set(["2H", "AS", "KD"]),
    );
  });
});
