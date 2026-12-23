// The odds calculator's rules, kept apart from the screen so they are easy to test.
import { BOARD_SIZE, type Slot, type Table } from "@/lib/card-slots";

export type SeatOdds = {
  win: number;
  tie: number;
  equity: number;
  outs: number | null;
  made: string | null;
};
export type Odds = { deals: number; margin: number; seats: SeatOdds[] };

const boardIsComplete = (cards: number) => cards === 0 || (cards >= 3 && cards <= BOARD_SIZE);

/** The API request for this table, or null while a hand or the flop is half entered.
 *  An empty hand means "unknown cards"; at least one hand must be known. */
export function oddsPath(game: string, holeCards: number, table: Table): string | null {
  const known = table.hands.filter((hand) => hand.length > 0);
  if (known.length === 0 || known.some((hand) => hand.length !== holeCards)) return null;
  if (!boardIsComplete(table.board.length)) return null;
  const query = new URLSearchParams({ game, board: table.board.join(",") });
  for (const hand of table.hands) query.append("hand", hand.join(","));
  return `/odds?${query}`;
}

/** Where the next card goes: the same hand or street until it is complete, then
 *  nowhere, so the keyboard gets out of the way of the new odds. */
export function slotAfter(table: Table, holeCards: number, row: Slot["row"]): Slot | null {
  const cards = row === "board" ? table.board.length : table.hands[row].length;
  const done = row === "board" ? boardIsComplete(cards) : cards === holeCards;
  return done ? null : { row, index: cards };
}

/** How many players one deck can serve. */
export const maxPlayers = (holeCards: number) =>
  Math.min(10, Math.floor((52 - BOARD_SIZE) / holeCards));

/** A chance as a whole percentage. Never rounds a real chance to 0% or 100%. */
export function percent(chance: number): string {
  const rounded = Math.round(chance * 100);
  if (rounded === 0 && chance > 0) return "<1%";
  if (rounded === 100 && chance < 1) return ">99%";
  return `${rounded}%`;
}

/** The share of the final pot you pay for: call 50 into 150 and you need 25%. */
export function equityNeeded(pot: number, call: number): number | null {
  return pot > 0 && call > 0 ? call / (pot + call) : null;
}
