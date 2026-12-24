"use client";

import { Segments } from "@/lib/segments";

// The poker games the app can judge. Keys match the API's `game_type`.

export const GAMES = [
  { key: "holdem", label: "Hold'em", holeCards: 2 },
  { key: "omaha", label: "Omaha", holeCards: 4 },
  { key: "omaha5", label: "Omaha 5", holeCards: 5 },
  { key: "omaha6", label: "Omaha 6", holeCards: 6 },
] as const;

export type GameType = (typeof GAMES)[number]["key"];

const find = (game: string) => GAMES.find((g) => g.key === game) ?? GAMES[0];

export const holeCardsFor = (game: string): number => find(game).holeCards;
export const gameLabel = (game: string): string => find(game).label;

export function GamePicker({
  game,
  onChange,
}: {
  game: GameType;
  onChange: (game: GameType) => void;
}) {
  return <Segments label="Game" options={[...GAMES]} value={game} onChange={onChange} />;
}
