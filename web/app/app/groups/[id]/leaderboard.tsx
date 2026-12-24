"use client";

import Link from "next/link";
import { useState } from "react";

import { Chip } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { netClass, netLabel } from "@/lib/money";
import { Name } from "@/lib/name";
import { type Range, RangeToggle } from "@/lib/range-toggle";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { useApi } from "@/lib/use-api";

type Entry = {
  user_id: string;
  display_name: string;
  is_me: boolean;
  net_profit: number;
  sessions_played: number;
  win_rate: number | null;
  current_streak: number;
};

const SORTS = [
  { key: "net_profit", label: "Money" },
  { key: "win_rate", label: "Nights won" },
  { key: "sessions_played", label: "Nights played" },
  { key: "current_streak", label: "Streak" },
] as const;

type Sort = (typeof SORTS)[number]["key"];

/** "4 in a row" from three nights on; shorter runs are luck. */
export function Streak({ nights }: { nights: number }) {
  if (Math.abs(nights) < 3) return null;
  return (
    <span className={`inline-flex items-center gap-1 ${nights > 0 ? "text-up" : "text-down"}`}>
      {nights > 0 && <Icon name="flame" size={15} />}
      {nights > 0 ? `${nights} won in a row` : `${-nights} lost in a row`}
    </span>
  );
}

export function Leaderboard({ groupId, currency }: { groupId: string; currency: string }) {
  const [range, setRange] = useState<Range>("all");
  const [sort, setSort] = useState<Sort>("net_profit");
  const { data: board, error } = useApi<{ entries: Entry[] }>(
    `/groups/${groupId}/leaderboard?range=${range}`,
    { keepPreviousData: true },
  );

  const entries = [...(board?.entries ?? [])].sort(
    (a, b) => (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity),
  );
  // Whoever won the most wears gold, wherever they land in the chosen order.
  const best = Math.max(0, ...entries.map((e) => e.net_profit));

  return (
    <section className="flex flex-col gap-3">
      <RangeToggle range={range} onChange={setRange} />
      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !board ? (
        <Loading />
      ) : entries.length === 0 ? (
        <Empty title={range === "all" ? "Nobody has won anything yet" : "No nights in this period"}>
          Close a night, and everyone&apos;s result shows up here.
        </Empty>
      ) : (
        <>
          <label className="flex items-center justify-end gap-1 text-sm text-muted">
            Sorted by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="min-h-10 rounded-lg bg-room font-medium text-ivory"
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <ol className="flex flex-col gap-1">
            {entries.map((e, i) => {
              const gold = best > 0 && e.net_profit === best;
              return (
                <li key={e.user_id}>
                  <Link
                    href={`/app/groups/${groupId}/members/${e.user_id}`}
                    className={`flex items-center gap-3 px-3 transition ${
                      gold ? "foil mb-1 rounded-3xl py-4" : "rounded-2xl py-2.5 hover:bg-panel"
                    }`}
                  >
                    <span
                      className={`w-4 text-center text-sm font-medium tabular-nums ${gold ? "" : "text-faint"}`}
                    >
                      {i + 1}
                    </span>
                    <Chip id={e.user_id} name={e.display_name} size={gold ? 48 : 40} />
                    <span className="min-w-0 flex-1">
                      <Name className="font-medium">{e.is_me ? "You" : e.display_name}</Name>
                      <span
                        className={`flex flex-wrap gap-x-2 text-sm ${gold ? "" : "text-muted"}`}
                      >
                        {e.sessions_played} {e.sessions_played === 1 ? "night" : "nights"}
                        {e.win_rate !== null && `, won ${Math.round(e.win_rate * 100)}%`}
                        {!gold && <Streak nights={e.current_streak} />}
                      </span>
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${gold ? "text-xl font-bold" : netClass(e.net_profit)}`}
                    >
                      {netLabel(e.net_profit, currency)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
