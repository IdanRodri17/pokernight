"use client";

import { Icon } from "@/lib/icons";

// The poker games the app can judge. Keys match the API's `game_type`.

export const GAMES = [
  { key: "holdem", label: "Hold'em", holeCards: 2 },
  { key: "omaha", label: "Omaha", holeCards: 4 },
  { key: "omaha5", label: "5-card Omaha", holeCards: 5 },
  { key: "omaha6", label: "6-card Omaha", holeCards: 6 },
] as const;

export type GameType = (typeof GAMES)[number]["key"];

const find = (game: string) => GAMES.find((g) => g.key === game) ?? GAMES[0];

export const holeCardsFor = (game: string): number => find(game).holeCards;
export const gameLabel = (game: string): string => find(game).label;

/** Which game it is, as the second line of a screen's title. Tapping the title changes it. */
export function GameChoice({
  game,
  onChange,
}: {
  game: GameType;
  onChange: (game: GameType) => void;
}) {
  return (
    <>
      <select
        aria-label="Game"
        value={game}
        onChange={(e) => onChange(e.target.value as GameType)}
        className="peer absolute inset-0 cursor-pointer bg-raised text-base opacity-0"
      >
        {GAMES.map((g) => (
          <option key={g.key} value={g.key}>
            {g.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden
        className="inline-flex items-center gap-1 rounded-full bg-black/25 py-0.5 pr-2 pl-3 font-medium text-ivory outline-ivory peer-focus-visible:outline-3"
      >
        {gameLabel(game)}
        <Icon name="next" size={14} className="rotate-90" />
      </span>
    </>
  );
}
