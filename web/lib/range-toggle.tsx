"use client";

// Shared all-time / this-year / this-month toggle, used by the group leaderboard,
// member stats, and the personal bankroll dashboard.

export type Range = "all" | "year" | "month";

export const RANGES: { key: Range; label: string }[] = [
  { key: "all", label: "All-time" },
  { key: "year", label: "This year" },
  { key: "month", label: "This month" },
];

export function RangeToggle({
  range,
  onChange,
}: {
  range: Range;
  onChange: (r: Range) => void;
}) {
  return (
    <div className="flex gap-1">
      {RANGES.map((r) => (
        <button
          key={r.key}
          type="button"
          onClick={() => onChange(r.key)}
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
            range === r.key
              ? "bg-emerald-500/15 text-emerald-300"
              : "text-neutral-500 hover:text-neutral-300"
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}
