"use client";

import { useState } from "react";

import { Chip, ChipColors } from "@/lib/chip";
import { formatMinor, netClass, netLabel } from "@/lib/money";
import { Name } from "@/lib/name";
import { BigNet, Net } from "@/lib/net";
import { clothFor } from "@/lib/palette";
import type { Person } from "@/lib/people";
import { type Range, RangeToggle } from "@/lib/range-toggle";
import { ClothScreen } from "@/lib/screen";
import { Empty, ErrorNote, Loading, ScreenState } from "@/lib/states";
import { Tile, Tiles } from "@/lib/tile";
import { ApiError, useApi } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { useGroup } from "../../group";

type Stats = Person & {
  net_profit: number;
  biggest_night: number | null;
  sessions_played: number;
  wins: number;
  total_buy_in_volume: number;
  most_rebuys: number;
  current_streak: number;
};

/** What one player has won at this table, and against whom. */
export function MemberStats({ groupId, memberId }: { groupId: string; memberId: string }) {
  const [range, setRange] = useState<Range>("all");
  const { data: group, error: groupError, mutate } = useGroup(groupId);
  const { data: board, error } = useApi<{ entries: Stats[] }>(
    `/groups/${groupId}/leaderboard?range=${range}`,
    { keepPreviousData: true },
  );

  // Somebody who left the table is only known from the results.
  const members: Person[] = group?.members ?? [];
  const past = (board?.entries ?? []).filter((e) => !members.some((m) => m.user_id === e.user_id));
  const people = [...members, ...past];
  const player = people.find((p) => p.user_id === memberId);

  if (!group || !player) {
    const unknown = group && board ? new ApiError("Not at this table", 404) : undefined;
    return (
      <ScreenState
        error={groupError ?? unknown}
        missing="This player isn't at your table."
        back={{ href: `/app/groups/${groupId}`, label: "Back to the table" }}
        onRetry={() => mutate()}
      />
    );
  }

  const { currency } = group;
  const stats = board?.entries.find((e) => e.user_id === memberId);
  const nights = stats?.sessions_played ?? 0;

  return (
    <ChipColors ids={members.map((m) => m.user_id)}>
      <ClothScreen
        cloth={clothFor(group.id)}
        title={group.name}
        back={{ href: `/app/groups/${groupId}`, label: "Back to the table" }}
        top={
          <div className="flex flex-col items-center px-5 pt-3 pb-8 text-center">
            <Chip id={player.user_id} name={player.display_name} size={112} />
            <h2 className="mt-4 max-w-full text-2xl font-bold tracking-tight">
              <Name>{player.display_name}</Name>
            </h2>
            <BigNet amount={stats?.net_profit ?? 0} currency={currency} className="mt-1" />
            <p className="mt-2 text-ivory/85">
              {nights === 0 ? "No nights yet" : nights === 1 ? "in 1 night" : `in ${nights} nights`}
            </p>
          </div>
        }
      >
        <RangeToggle range={range} onChange={setRange} />
        {error ? (
          <ErrorNote>{error.message}</ErrorNote>
        ) : !board ? (
          <Loading />
        ) : !stats ? (
          <Empty title="No results in this period">Closed nights are counted here.</Empty>
        ) : (
          <Numbers stats={stats} currency={currency} />
        )}
        <HeadToHead
          groupId={groupId}
          player={player}
          others={people.filter((p) => p !== player)}
          range={range}
          currency={currency}
        />
      </ClothScreen>
    </ChipColors>
  );
}

function Numbers({ stats, currency }: { stats: Stats; currency: string }) {
  const { sessions_played: nights, wins, current_streak: streak } = stats;
  const best = stats.biggest_night ?? 0;
  const average = Math.round(stats.net_profit / nights / 100) * 100; // whole amounts
  return (
    <Tiles>
      <Tile label="Best night">
        <Net amount={best} currency={currency} />
      </Tile>
      <Tile label="On average">
        <Net amount={average} currency={currency} />
      </Tile>
      <Tile label="Nights won">
        {wins} of {nights}
      </Tile>
      <Tile label="Streak">
        {streak > 0
          ? `${streak} ${streak === 1 ? "win" : "wins"}`
          : streak < 0
            ? `${-streak} ${streak === -1 ? "loss" : "losses"}`
            : "None"}
      </Tile>
      <Tile label="Total bought in">{formatMinor(stats.total_buy_in_volume, currency)}</Tile>
      <Tile label="Most rebuys in a night">{stats.most_rebuys}</Tile>
    </Tiles>
  );
}

/** The payments between two players over all their nights. */
function HeadToHead({
  groupId,
  player,
  others,
  range,
  currency,
}: {
  groupId: string;
  player: Person;
  others: Person[];
  range: Range;
  currency: string;
}) {
  const myId = useUserId();
  const [picked, setPicked] = useState("");
  // Me against them, unless this is my own page or somebody else was picked.
  const rival =
    others.find((p) => p.user_id === picked) ??
    others.find((p) => p.user_id === myId) ??
    others[0];
  const { data, error } = useApi<{
    a_paid_b: number;
    b_paid_a: number;
    net: number;
    settlement_count: number;
  }>(
    rival
      ? `/groups/${groupId}/headtohead?a=${player.user_id}&b=${rival.user_id}&range=${range}`
      : null,
    { keepPreviousData: true },
  );

  if (!rival) return null;

  const name = (p: Person) => <bdi>{p.user_id === myId ? "you" : p.display_name}</bdi>;
  const has = (p: Person) => (p.user_id === myId ? "have" : "has");
  const [ahead, behind] = data && data.net < 0 ? [rival, player] : [player, rival];

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="shrink-0 font-semibold">Head to head</h2>
        <label className="flex min-w-0 items-center gap-1 text-sm text-muted">
          Against
          <select
            value={rival.user_id}
            onChange={(e) => setPicked(e.target.value)}
            className="min-h-10 min-w-0 truncate rounded-lg bg-room font-medium text-ivory"
          >
            {others.map((p) => (
              <option key={p.user_id} value={p.user_id}>
                {p.user_id === myId ? "You" : p.display_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !data ? (
        <Loading />
      ) : (
        <div className="rounded-3xl bg-panel p-5 text-center">
          <div className="flex items-center justify-center gap-4">
            <Chip id={player.user_id} name={player.display_name} size={56} />
            <strong
              className={`text-[min(30px,7vw)] font-bold tracking-tight whitespace-nowrap ${netClass(data.net)}`}
            >
              {netLabel(data.net, currency)}
            </strong>
            <Chip id={rival.user_id} name={rival.display_name} size={56} />
          </div>
          <p className="mt-3 font-medium first-letter:uppercase">
            {data.net === 0 ? (
              <>
                {name(player)} and {name(rival)} are even
              </>
            ) : (
              <>
                {name(ahead)} {has(ahead)} won {formatMinor(Math.abs(data.net), currency)} from{" "}
                {name(behind)}
              </>
            )}
          </p>
          <p className="mt-1 text-sm text-muted first-letter:uppercase">
            {name(player)} paid {formatMinor(data.a_paid_b, currency)} and got{" "}
            {formatMinor(data.b_paid_a, currency)}, in {data.settlement_count}{" "}
            {data.settlement_count === 1 ? "payment" : "payments"}
          </p>
        </div>
      )}
    </section>
  );
}
