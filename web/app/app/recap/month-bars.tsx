"use client";

import { useState } from "react";

import { netLabel } from "@/lib/money";
import { Net } from "@/lib/net";

export type Month = { net: number; games: number };

const NAMES = Array.from({ length: 12 }, (_, m) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(Date.UTC(2026, m)),
);

const games = (n: number) => (n === 0 ? "No games" : n === 1 ? "1 game" : `${n} games`);

/** The year month by month: up for won, down for lost. Tap a month to read it. */
export function MonthBars({ months, currency }: { months: Month[]; currency: string }) {
  const nets = months.map((m) => m.net);
  const [selected, setSelected] = useState(() =>
    nets.reduce(
      (best, net, i) =>
        months[i].games && (!months[best].games || net > nets[best]) ? i : best,
      0,
    ),
  );
  const month = months[selected];

  const high = Math.max(0, ...nets);
  const span = high - Math.min(0, ...nets) || 1;
  const percent = (n: number) => `${(n / span) * 100}%`;

  return (
    <section className="rounded-3xl bg-panel px-3 pt-4 pb-2">
      <h2 className="sr-only">Month by month</h2>
      <p className="flex justify-between gap-3 px-1.5" aria-live="polite">
        <span>
          <strong className="block font-semibold">{NAMES[selected]}</strong>{" "}
          <span className="text-sm text-muted">{games(month.games)}</span>
        </span>
        {month.games > 0 && <Net amount={month.net} currency={currency} />}
      </p>
      <div className="mt-3 flex">
        {months.map(({ net, games: played }, i) => (
          <button
            key={NAMES[i]}
            type="button"
            onClick={() => setSelected(i)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setSelected(i)}
            aria-pressed={selected === i}
            aria-label={`${NAMES[i]}: ${games(played)}${played ? `, ${netLabel(net, currency)}` : ""}`}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl py-2 text-xs transition ${
              selected === i ? "bg-lifted font-semibold" : "text-muted"
            }`}
          >
            <span className="relative block h-32 w-full">
              <span
                className="absolute inset-x-0 h-px bg-white/25"
                style={{ top: percent(high) }}
              />
              {net !== 0 && (
                <span
                  className={`absolute left-1/2 min-h-[3px] w-3.5 max-w-3/5 -translate-x-1/2 ${
                    net > 0 ? "rounded-t bg-up" : "rounded-b bg-down"
                  }`}
                  style={
                    net > 0
                      ? { bottom: percent(span - high), height: percent(net) }
                      : { top: percent(high), height: percent(-net) }
                  }
                />
              )}
            </span>
            {NAMES[i][0]}
          </button>
        ))}
      </div>
    </section>
  );
}
