// The odds calculator's rules, kept apart from the screen so they are easy to test.
import { BOARD_SIZE, type Table } from "@/lib/card-slots";
import { type GameType, holeCardsFor } from "@/lib/games";

export type SeatOdds = {
  win: number;
  tie: number;
  equity: number;
  outs: number | null;
  made: string | null;
};
export type Odds = { deals: number; margin: number; seats: SeatOdds[] };

/** The API request for this table, or null while a hand or the flop is half entered.
 *  An empty hand means "unknown cards"; at least one hand must be known. */
export function oddsPath(game: GameType, { board, hands }: Table): string | null {
  const known = hands.filter((hand) => hand.length > 0);
  if (known.length === 0 || known.some((hand) => hand.length !== holeCardsFor(game))) return null;
  if (board.length > 0 && (board.length < 3 || board.length > BOARD_SIZE)) return null;
  const query = new URLSearchParams({ game, board: board.join(",") });
  for (const hand of hands) query.append("hand", hand.join(","));
  return `/odds?${query}`;
}

/** A chance as a whole percentage. Never rounds a real chance to 0% or 100%. */
export function percent(chance: number): string {
  const rounded = Math.round(chance * 100);
  if (rounded === 0 && chance > 0) return "<1%";
  if (rounded === 100 && chance < 1) return ">99%";
  return `${rounded}%`;
}

/** The share of the final pot you pay for: call 50 into 150 and you need 25%. */
export const equityNeeded = (pot: number, call: number) => call / (pot + call);
