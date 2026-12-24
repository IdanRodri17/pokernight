"use client";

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
  return (
    <div role="radiogroup" aria-label="Game" className="grid w-full grid-cols-4 gap-1.5">
      {GAMES.map((g) => (
        <button
          key={g.key}
          type="button"
          role="radio"
          aria-checked={game === g.key}
          onClick={() => onChange(g.key)}
          className={`h-10 rounded-lg border text-xs font-medium transition ${
            game === g.key
              ? "border-emerald-600/50 bg-emerald-500/15 text-emerald-300"
              : "border-neutral-700 text-neutral-400 hover:text-neutral-200"
          }`}
        >
          {g.label}
        </button>
      ))}
    </div>
  );
}
