"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { formatMinor } from "@/lib/money";

export type LeaderboardEntry = {
  user_id: string;
  display_name: string;
  is_guest: boolean;
  is_me: boolean;
  net_profit: number;
  biggest_night: number | null;
  sessions_played: number;
  wins: number;
  win_rate: number | null;
  total_buy_in_volume: number;
  most_rebuys: number;
  current_streak: number;
};

type Board = {
  group_id: string;
  currency: string;
  range: string;
  entries: LeaderboardEntry[];
};

export type Range = "all" | "year" | "month";

export const RANGES: { key: Range; label: string }[] = [
  { key: "all", label: "All-time" },
  { key: "year", label: "This year" },
  { key: "month", label: "This month" },
];

type SortKey = "net_profit" | "win_rate" | "sessions_played" | "current_streak";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "net_profit", label: "Net" },
  { key: "win_rate", label: "Win %" },
  { key: "sessions_played", label: "Games" },
  { key: "current_streak", label: "Streak" },
];

export function netClass(n: number): string {
  return n > 0 ? "text-emerald-300" : n < 0 ? "text-red-300" : "text-neutral-400";
}

export function netLabel(n: number, currency: string): string {
  return `${n > 0 ? "+" : ""}${formatMinor(n, currency)}`;
}

export function streakBadge(streak: number) {
  if (streak >= 3)
    return (
      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
        🔥 {streak}W
      </span>
    );
  if (streak <= -3)
    return (
      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-300">
        🥶 {-streak}L
      </span>
    );
  return null;
}

export function streakText(streak: number): string {
  if (streak > 0) return `${streak}W streak`;
  if (streak < 0) return `${-streak}L streak`;
  return "—";
}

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

export function Leaderboard({
  groupId,
  currency,
}: {
  groupId: string;
  currency: string;
}) {
  const { data } = useSession();
  const token = data?.accessToken;
  const [range, setRange] = useState<Range>("all");
  const [sort, setSort] = useState<SortKey>("net_profit");
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/groups/${groupId}/leaderboard?range=${range}`, token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setBoard(body);
      setError("");
    } else {
      setError(apiError(body, "Couldn't load the leaderboard"));
    }
  }, [token, groupId, range]);

  useEffect(() => {
    load();
  }, [load]);

  const entries = board
    ? [...board.entries].sort((x, y) => {
        const av = x[sort] ?? -Infinity;
        const bv = y[sort] ?? -Infinity;
        return (bv as number) - (av as number);
      })
    : [];

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-400">Leaderboard</h2>
        <RangeToggle range={range} onChange={setRange} />
      </div>

      {board !== null && board.entries.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          <span className="mr-1 self-center text-[11px] text-neutral-600">Sort by</span>
          {SORTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSort(s.key)}
              className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                sort === s.key
                  ? "border-neutral-600 text-neutral-200"
                  : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      ) : board === null ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
          No results yet — close a session and the leaderboard fills in.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((e, i) => (
            <li key={e.user_id}>
              <Link
                href={`/app/groups/${groupId}/members/${e.user_id}`}
                className={`flex items-center justify-between rounded-lg border px-4 py-3 transition hover:border-neutral-700 ${
                  e.is_me
                    ? "border-emerald-700/50 bg-emerald-500/5"
                    : "border-neutral-800 bg-neutral-900/60"
                }`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="w-4 shrink-0 text-right text-xs text-neutral-500">
                      {i + 1}
                    </span>
                    <span className="truncate font-medium">{e.display_name}</span>
                    {e.is_me && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                        You
                      </span>
                    )}
                    {e.is_guest && (
                      <span className="rounded-full bg-neutral-700/50 px-2 py-0.5 text-[10px] font-semibold uppercase text-neutral-300">
                        Guest
                      </span>
                    )}
                    {streakBadge(e.current_streak)}
                  </span>
                  <span className="ml-6 mt-1 flex gap-3 text-xs text-neutral-500">
                    <span>{e.sessions_played} games</span>
                    <span>
                      {e.win_rate === null
                        ? "—"
                        : `${Math.round(e.win_rate * 100)}% win`}
                    </span>
                  </span>
                </span>
                <span className={`shrink-0 text-sm font-semibold ${netClass(e.net_profit)}`}>
                  {netLabel(e.net_profit, currency)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
