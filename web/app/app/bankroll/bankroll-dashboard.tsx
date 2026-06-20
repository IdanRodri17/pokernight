"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { FELT_SOFT } from "@/lib/felt";
import { netClass, netLabel } from "@/lib/money";
import { type Range, RangeToggle } from "@/lib/range-toggle";

import { BankrollGraph } from "./bankroll-graph";

type Location = { location: string; net: number; count: number };
type TimelineItem = {
  date: string;
  location: string;
  net: number;
  source: "manual" | "group";
  ref_id: string;
};
type Bankroll = {
  range: string;
  currency: string;
  total_net: number;
  sessions_count: number;
  win_rate: number | null;
  avg_session: number | null;
  biggest_win: number | null;
  biggest_loss: number | null;
  hours: number | null;
  hourly_rate: number | null;
  by_location: Location[];
  series: { date: string; cumulative_net: number }[];
  timeline: TimelineItem[];
};

function Tile({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 px-3 py-2.5">
      <p className="text-[11px] text-neutral-500">{label}</p>
      <p className={`mt-0.5 text-sm font-semibold ${valueClass ?? "text-neutral-200"}`}>{value}</p>
    </div>
  );
}

export function BankrollDashboard() {
  const { data } = useSession();
  const token = data?.accessToken;
  const [range, setRange] = useState<Range>("all");
  const [b, setB] = useState<Bankroll | null>(null);
  const [error, setError] = useState("");
  const cur = b?.currency ?? "ILS";
  const money = (n: number | null) => (n === null ? "—" : netLabel(n, cur));

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/me/bankroll?range=${range}`, token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setB(body);
      setError("");
    } else {
      setError(apiError(body, "Couldn't load your bankroll"));
    }
  }, [token, range]);

  useEffect(() => {
    load();
  }, [load]);

  // The export endpoint is auth-gated, so fetch as a blob and trigger a download.
  async function exportCsv() {
    if (!token) return;
    const res = await apiFetch(`/me/bankroll/export.csv?range=${range}`, token);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pokernight-bankroll-${range}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Home
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">📈 My Bankroll</h1>
        <Link
          href="/app/bankroll/new"
          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400"
        >
          + Add entry
        </Link>
      </div>

      {error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}
      {b === null ? (
        error ? null : <p className="text-sm text-neutral-600">Loading…</p>
      ) : (
        <>
          {/* Lifetime net */}
          <div
            className="rounded-xl border border-emerald-900/30 p-5 text-center"
            style={{ background: FELT_SOFT }}
          >
            <div className="flex items-center justify-center">
              <RangeToggle range={range} onChange={setRange} />
            </div>
            <p className="mt-3 text-xs text-neutral-500">Lifetime net</p>
            <p className={`mt-1 text-4xl font-bold ${netClass(b.total_net)}`}>
              {netLabel(b.total_net, cur)}
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              across {b.sessions_count} {b.sessions_count === 1 ? "game" : "games"}
            </p>
          </div>

          {b.sessions_count === 0 ? (
            <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
              Nothing in this range yet. Log a game you played elsewhere, or close a
              group session.
            </p>
          ) : (
            <>
              {/* Cumulative profit graph (the bankroll curve) */}
              <BankrollGraph series={b.series} currency={cur} />

              {/* Stat tiles */}
              <div className="grid grid-cols-2 gap-2">
                <Tile label="Games" value={`${b.sessions_count}`} />
                <Tile
                  label="Win rate"
                  value={b.win_rate === null ? "—" : `${Math.round(b.win_rate * 100)}%`}
                />
                <Tile label="Avg / game" value={money(b.avg_session)} valueClass={netClass(b.avg_session ?? 0)} />
                <Tile label="Biggest win" value={money(b.biggest_win)} valueClass="text-emerald-300" />
                <Tile label="Biggest loss" value={money(b.biggest_loss)} valueClass="text-red-300" />
                {b.hours !== null && (
                  <Tile
                    label="Hourly rate"
                    value={b.hourly_rate === null ? "—" : `${netLabel(b.hourly_rate, cur)}/hr`}
                    valueClass={netClass(b.hourly_rate ?? 0)}
                  />
                )}
              </div>
              {b.hours !== null && (
                <p className="-mt-3 text-center text-xs text-neutral-600">
                  {b.hours}h played
                </p>
              )}

              {/* By location */}
              {b.by_location.length > 0 && (
                <section>
                  <h2 className="mb-2 text-sm font-semibold text-neutral-400">By location</h2>
                  <ul className="flex flex-col gap-2">
                    {b.by_location.map((l) => (
                      <li
                        key={l.location}
                        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-2.5"
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-medium">{l.location}</span>
                          <span className="ml-2 text-xs text-neutral-500">
                            {l.count} {l.count === 1 ? "game" : "games"}
                          </span>
                        </span>
                        <span className={`shrink-0 text-sm font-semibold ${netClass(l.net)}`}>
                          {netLabel(l.net, cur)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Timeline */}
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-400">Results</h2>
                  <button
                    onClick={exportCsv}
                    className="text-xs text-emerald-400 hover:underline"
                  >
                    ⬇ Export CSV
                  </button>
                </div>
                <ul className="flex flex-col gap-2">
                  {b.timeline.map((t, i) => {
                    const href =
                      t.source === "manual"
                        ? `/app/bankroll/${t.ref_id}/edit`
                        : `/app/sessions/${t.ref_id}`;
                    return (
                      <li key={`${t.source}-${t.ref_id}-${i}`}>
                        <Link
                          href={href}
                          className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
                        >
                          <span className="min-w-0">
                            <span className="flex items-center gap-2">
                              <span className="truncate font-medium">{t.location}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  t.source === "group"
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-neutral-700/50 text-neutral-300"
                                }`}
                              >
                                {t.source}
                              </span>
                            </span>
                            <span className="mt-0.5 block text-xs text-neutral-500">{t.date}</span>
                          </span>
                          <span className={`shrink-0 text-sm font-semibold ${netClass(t.net)}`}>
                            {netLabel(t.net, cur)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}

          <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-xs text-neutral-500">
            Your PokerNight group games are counted automatically — add entries here only
            for games played elsewhere.
          </p>
        </>
      )}
    </main>
  );
}
