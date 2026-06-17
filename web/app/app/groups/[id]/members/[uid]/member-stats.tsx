"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { formatMinor, netClass, netLabel } from "@/lib/money";
import { type Range, RangeToggle } from "@/lib/range-toggle";

import { type LeaderboardEntry, streakText } from "../../leaderboard";

type Member = {
  user_id: string;
  display_name: string;
  role: string;
  status: string;
  is_guest: boolean;
};

type Detail = {
  id: string;
  name: string;
  currency: string;
  members: Member[];
};

// A player we can view / compare: an active member or anyone with closed-session
// history (which includes removed members and guests, surfaced by the leaderboard).
type Person = { user_id: string; display_name: string; is_guest: boolean };

type HeadToHead = {
  range: string;
  player_a: { user_id: string; display_name: string };
  player_b: { user_id: string; display_name: string };
  a_paid_b: number;
  b_paid_a: number;
  net: number;
  settlement_count: number;
};

function Tile({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 px-3 py-2.5">
      <p className="text-[11px] text-neutral-500">{label}</p>
      <p className={`mt-0.5 text-sm font-semibold ${valueClass ?? "text-neutral-200"}`}>
        {value}
      </p>
    </div>
  );
}

export function MemberStats({
  groupId,
  memberId,
}: {
  groupId: string;
  memberId: string;
}) {
  const { data } = useSession();
  const token = data?.accessToken;
  const myId = data?.user?.id;

  const [detail, setDetail] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [range, setRange] = useState<Range>("all");
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [opponentId, setOpponentId] = useState<string>("");
  const [h2h, setH2h] = useState<HeadToHead | null>(null);
  const [h2hError, setH2hError] = useState("");
  const [error, setError] = useState("");

  const loadDetail = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/groups/${groupId}`, token);
    if (res.ok) {
      setDetail(await res.json());
    } else if (res.status === 404) {
      setNotFound(true);
    }
  }, [token, groupId]);

  const loadBoard = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/groups/${groupId}/leaderboard?range=${range}`, token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setEntries(body.entries);
      setError("");
    } else {
      setEntries([]); // exit the loading state ([] != null) so the error banner renders
      setError(apiError(body, "Couldn't load stats"));
    }
  }, [token, groupId, range]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // Resolve identities from active members AND players with history, so a removed
  // member (present on the leaderboard but not in the active member list) still
  // renders and can be picked as a head-to-head opponent.
  const people = useMemo(() => {
    const map = new Map<string, Person>();
    for (const m of detail?.members ?? [])
      map.set(m.user_id, {
        user_id: m.user_id,
        display_name: m.display_name,
        is_guest: m.is_guest,
      });
    for (const e of entries ?? [])
      if (!map.has(e.user_id))
        map.set(e.user_id, {
          user_id: e.user_id,
          display_name: e.display_name,
          is_guest: e.is_guest,
        });
    return map;
  }, [detail, entries]);

  const member = people.get(memberId);
  const opponents = useMemo(
    () =>
      [...people.values()]
        .filter((p) => p.user_id !== memberId)
        .sort((a, b) => a.display_name.localeCompare(b.display_name)),
    [people, memberId],
  );

  // The effective opponent: an explicit pick, else "you", else the first other
  // player. Derived during render (no effect) so there's no cascading re-render.
  const selectedOpponentId = useMemo(
    () =>
      opponentId ||
      opponents.find((m) => m.user_id === myId)?.user_id ||
      opponents[0]?.user_id ||
      "",
    [opponentId, opponents, myId],
  );

  const loadH2h = useCallback(async () => {
    if (!token || !selectedOpponentId) return;
    setH2h(null); // clear stale numbers while refetching for a new opponent/range
    setH2hError("");
    const res = await apiFetch(
      `/groups/${groupId}/headtohead?a=${memberId}&b=${selectedOpponentId}&range=${range}`,
      token,
    );
    const body = await res.json().catch(() => null);
    if (res.ok) setH2h(body);
    else setH2hError(apiError(body, "Couldn't load head-to-head"));
  }, [token, groupId, memberId, selectedOpponentId, range]);

  useEffect(() => {
    loadH2h();
  }, [loadH2h]);

  // Genuinely not in the group: both sources loaded and neither knows this id.
  if (notFound || (detail && entries !== null && !member)) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">This player isn&apos;t in the group.</p>
        <Link
          href={`/app/groups/${groupId}`}
          className="text-sm text-emerald-400 hover:underline"
        >
          ← Back to the group
        </Link>
      </main>
    );
  }

  if (!detail || entries === null || !member) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
        <p className="text-sm text-neutral-600">Loading…</p>
      </main>
    );
  }

  const cur = detail.currency;
  const stat = entries.find((e) => e.user_id === memberId);
  const isMe = member.user_id === myId;
  const subjectName = isMe ? "You" : member.display_name;

  const opp = opponents.find((m) => m.user_id === selectedOpponentId);
  const oppIsMe = opp?.user_id === myId;
  const oppLabel = oppIsMe ? "you" : opp?.display_name ?? "";

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link
        href={`/app/groups/${groupId}`}
        className="text-sm text-neutral-500 hover:text-neutral-300"
      >
        ← {detail.name}
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          {member.display_name}
          {member.is_guest && (
            <span className="rounded-full bg-neutral-700/50 px-2 py-0.5 text-[10px] font-semibold uppercase text-neutral-300">
              Guest
            </span>
          )}
        </h1>
        <RangeToggle range={range} onChange={setRange} />
      </div>

      {error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {/* Headline net */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4 text-center">
        <p className="text-xs text-neutral-500">Net profit</p>
        <p className={`mt-1 text-3xl font-bold ${netClass(stat?.net_profit ?? 0)}`}>
          {netLabel(stat?.net_profit ?? 0, cur)}
        </p>
        <p className="mt-1 text-xs text-neutral-600">
          {stat ? `over ${stat.sessions_played} closed sessions` : "no results in this range yet"}
        </p>
      </div>

      {/* Stat tiles */}
      {stat && (
        <div className="grid grid-cols-2 gap-2">
          <Tile
            label="Biggest night"
            value={stat.biggest_night === null ? "—" : netLabel(stat.biggest_night, cur)}
            valueClass={
              stat.biggest_night === null ? undefined : netClass(stat.biggest_night)
            }
          />
          <Tile
            label="Win rate"
            value={
              stat.win_rate === null
                ? "—"
                : `${Math.round(stat.win_rate * 100)}% (${stat.wins}/${stat.sessions_played})`
            }
          />
          <Tile label="Sessions played" value={`${stat.sessions_played}`} />
          <Tile label="Buy-in volume" value={formatMinor(stat.total_buy_in_volume, cur)} />
          <Tile label="Most rebuys (1 night)" value={`${stat.most_rebuys}`} />
          <Tile
            label="Current streak"
            value={streakText(stat.current_streak)}
            valueClass={netClass(stat.current_streak)}
          />
        </div>
      )}

      {/* Head-to-head */}
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-400">Head-to-head</h2>
          {opponents.length > 0 && (
            <select
              value={selectedOpponentId}
              onChange={(e) => setOpponentId(e.target.value)}
              className="max-w-[55%] truncate rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-neutral-200 outline-none focus:border-neutral-500"
            >
              {opponents.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  vs {m.user_id === myId ? "you" : m.display_name}
                  {m.is_guest ? " (guest)" : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        {opponents.length === 0 ? (
          <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
            No one else in the group yet.
          </p>
        ) : h2hError ? (
          <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
            {h2hError}
          </p>
        ) : h2h === null ? (
          <p className="text-sm text-neutral-600">Loading…</p>
        ) : (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
            <p className={`text-center text-2xl font-bold ${netClass(h2h.net)}`}>
              {h2h.net === 0 ? formatMinor(0, cur) : netLabel(h2h.net, cur)}
            </p>
            <p className="mt-1 text-center text-sm text-neutral-400">
              {h2h.net > 0
                ? `${subjectName} ${isMe ? "have" : "has"} taken ${formatMinor(h2h.net, cur)} off ${oppLabel}`
                : h2h.net < 0
                  ? `${oppIsMe ? "You have" : `${oppLabel} has`} taken ${formatMinor(-h2h.net, cur)} off ${isMe ? "you" : member.display_name}`
                  : `${subjectName} and ${oppLabel} are all square`}
            </p>
            <p className="mt-3 text-center text-xs text-neutral-600">
              {member.display_name} paid {formatMinor(h2h.a_paid_b, cur)} ·{" "}
              {opp?.display_name} paid {formatMinor(h2h.b_paid_a, cur)} · {h2h.settlement_count}{" "}
              transfer{h2h.settlement_count === 1 ? "" : "s"}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
