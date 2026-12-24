// Filling a table with cards, one tap at a time. Pure functions, so the rules
// are easy to test; the screens only hold the state.
import { MAX_SEATS } from "@/lib/seats";

/** The board and each player's hole cards, as codes like "AS" or "10C". */
export type Table = { board: string[]; hands: string[][] };

/** One place on the table. An index equal to the row's length is its next empty slot. */
export type Slot = { row: "board" | number; index: number };

export const BOARD_SIZE = 5;

const cardsIn = (table: Table, row: Slot["row"]) =>
  row === "board" ? table.board : (table.hands[row] ?? []);

function withRow(table: Table, row: Slot["row"], cards: string[]): Table {
  return row === "board"
    ? { ...table, board: cards }
    : { ...table, hands: table.hands.map((hand, i) => (i === row ? cards : hand)) };
}

export function placeCard(table: Table, { row, index }: Slot, card: string): Table {
  const cards = cardsIn(table, row);
  return withRow(
    table,
    row,
    index < cards.length ? cards.map((c, i) => (i === index ? card : c)) : [...cards, card],
  );
}

export function removeCard(table: Table, { row, index }: Slot): Table {
  return withRow(
    table,
    row,
    cardsIn(table, row).filter((_, i) => i !== index),
  );
}

/** The next empty slot: the rest of the current row first, then the other rows as
 *  they appear on screen (first player, board, everyone else). Null when full. */
export function nextSlot(table: Table, holeCards: number, from: Slot["row"]): Slot | null {
  const seats = table.hands.map((_, i) => i);
  const rows: Slot["row"][] = [...seats.slice(0, 1), "board", ...seats.slice(1)];
  const start = Math.max(0, rows.indexOf(from));
  for (const row of [...rows.slice(start), ...rows.slice(0, start)]) {
    const used = cardsIn(table, row).length;
    if (used < (row === "board" ? BOARD_SIZE : holeCards)) return { row, index: used };
  }
  return null;
}

/** The same deal for a game with more or fewer hole cards. */
export function withHoleCards(table: Table, holeCards: number): Table {
  return { ...table, hands: table.hands.map((hand) => hand.slice(0, holeCards)) };
}

/** How many players one deck can serve. */
export const maxPlayers = (holeCards: number) =>
  Math.min(MAX_SEATS, Math.floor((52 - BOARD_SIZE) / holeCards));

export function cardsInPlay(table: Table): Set<string> {
  return new Set([...table.board, ...table.hands.flat()]);
}
