"use client";

// A single card the user can correct: rank + suit dropdowns -> "AS", "10C".
// Shared by the guest winner flow and the signed-in hand logger.

export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS = [
  { v: "S", label: "♠" },
  { v: "H", label: "♥" },
  { v: "D", label: "♦" },
  { v: "C", label: "♣" },
];

export function parseCard(card: string) {
  const c = (card ?? "").toUpperCase();
  const suit = c.slice(-1);
  const rank = c.slice(0, -1);
  return {
    rank: RANKS.includes(rank) ? rank : "A",
    suit: ["S", "H", "D", "C"].includes(suit) ? suit : "S",
  };
}

export function CardEditor({
  card,
  onChange,
}: {
  card: string;
  onChange: (next: string) => void;
}) {
  const { rank, suit } = parseCard(card);
  const isRed = suit === "H" || suit === "D";

  return (
    <span
      className={`inline-flex overflow-hidden rounded-md border border-neutral-700 bg-neutral-900 text-sm font-semibold ${
        isRed ? "text-red-400" : "text-neutral-100"
      }`}
    >
      <select
        aria-label="Rank"
        value={rank}
        onChange={(e) => onChange(e.target.value + suit)}
        className="cursor-pointer bg-transparent py-1.5 pl-2 pr-1 outline-none"
      >
        {RANKS.map((r) => (
          <option key={r} value={r} className="bg-neutral-900 text-neutral-100">
            {r}
          </option>
        ))}
      </select>
      <select
        aria-label="Suit"
        value={suit}
        onChange={(e) => onChange(rank + e.target.value)}
        className="cursor-pointer bg-transparent py-1.5 pl-1 pr-2 outline-none"
      >
        {SUITS.map((s) => (
          <option key={s.v} value={s.v} className="bg-neutral-900 text-neutral-100">
            {s.label}
          </option>
        ))}
      </select>
    </span>
  );
}

// Read-only display of a card code, e.g. "AS" -> ♠A (red for hearts/diamonds).
export function CardChip({ card }: { card: string }) {
  const { rank, suit } = parseCard(card);
  const label = SUITS.find((s) => s.v === suit)?.label ?? "♠";
  const isRed = suit === "H" || suit === "D";
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm font-semibold ${
        isRed ? "text-red-400" : "text-neutral-100"
      }`}
    >
      {rank}
      {label}
    </span>
  );
}
