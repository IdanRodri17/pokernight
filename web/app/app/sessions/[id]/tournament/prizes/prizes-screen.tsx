"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { PRIMARY } from "@/lib/button";
import { INPUT } from "@/lib/field";
import { formatMinor } from "@/lib/money";
import { Name } from "@/lib/name";
import { SPLITS, ordinal, prizes, usualPlaces } from "@/lib/prizes";
import { Screen } from "@/lib/screen";
import { Segments } from "@/lib/segments";
import { Empty, ErrorNote, ScreenState } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

import type { Night } from "../../night";
import { finishers, useTournament } from "../tournament";

export function PrizesScreen({ nightId }: { nightId: string }) {
  const { data: night, error, mutate } = useApi<Night>(`/sessions/${nightId}`);
  const [tournament, store] = useTournament(nightId);
  const router = useRouter();
  const back = tournament
    ? { href: `/app/sessions/${nightId}/tournament`, label: "Back to the clock" }
    : { href: `/app/sessions/${nightId}`, label: "Back to the night" };

  if (!night || tournament === undefined) {
    return (
      <ScreenState
        error={error}
        missing="This night doesn't exist, or you're not one of the table's players."
        back={back}
        onRetry={() => mutate()}
      />
    );
  }
  return (
    <Screen title="Prizes" back={back}>
      {night.status !== "open" ? (
        <Empty title="This night is over">The results are on its page.</Empty>
      ) : night.players.length < 2 ? (
        <Empty title="There is no pot yet">
          Everybody buys in on the page of the night. What they put in is the prize money.
        </Empty>
      ) : (
        <Split
          night={night}
          out={tournament?.out ?? []}
          onGiven={async (after) => {
            await mutate(after, { revalidate: false });
            store(null); // the clock has done its work
            router.push(`/app/sessions/${nightId}`);
          }}
        />
      )}
    </Screen>
  );
}

/** Who gets what. Whoever finished where is known if the clock was told who is out. */
function Split({
  night,
  out,
  onGiven,
}: {
  night: Night;
  out: string[];
  onGiven: (after: Night) => Promise<void>;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const { players, total_buy_ins: pot, currency } = night;
  // What was changed by hand. Everything else follows from the night and the clock.
  const [split, setSplit] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const percents = split ?? SPLITS[usualPlaces(players.length)].map(String);
  const finished = finishers(players, out);
  const winners = percents.map((_, i) => picked[i] ?? finished[i]?.user_id ?? "");

  const places = percents.length;
  const total = percents.reduce((sum, percent) => sum + Number(percent), 0);
  const amounts = prizes(pot, percents.map(Number));
  const known = winners.filter(Boolean);
  const problem =
    total !== 100
      ? `That is ${total}% of the pot. ${total < 100 ? `${100 - total}% is left.` : `${total - 100}% too much.`}`
      : new Set(known).size < known.length && "Nobody can finish in two places.";

  return (
    <>
      <p className="px-1 text-muted">
        <strong className="font-semibold text-ivory">{formatMinor(pot, currency)}</strong> from{" "}
        {players.length} players
      </p>
      {players.length > 2 && (
        <div>
          <p className="mb-1.5 px-1 text-sm font-medium text-muted">Places that win something</p>
          <Segments
            label="Places that win something"
            options={Object.keys(SPLITS)
              .filter((n) => Number(n) < players.length)
              .map((n) => ({ key: n, label: n }))}
            value={String(places)}
            onChange={(n) => setSplit(SPLITS[Number(n)].map(String))}
          />
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {percents.map((percent, i) => {
          const place = ordinal(i + 1);
          const winner = players.find((p) => p.user_id === winners[i]);
          return (
            <li
              key={i}
              className="grid grid-cols-[2rem_minmax(0,1fr)_4.25rem_auto] items-center gap-x-2.5"
            >
              <span className="font-semibold">{place}</span>
              {night.is_host ? (
                <select
                  aria-label={`Who finished ${place}?`}
                  value={winners[i]}
                  onChange={(e) => setPicked({ ...picked, [i]: e.target.value })}
                  className={`${INPUT} px-3!`}
                >
                  <option value="">Who?</option>
                  {players.map((p) => (
                    <option key={p.user_id} value={p.user_id}>
                      {p.display_name}
                    </option>
                  ))}
                </select>
              ) : (
                <Name>{winner?.display_name ?? "Not decided"}</Name>
              )}
              <span className="relative">
                <input
                  aria-label={`Percent for ${place}`}
                  inputMode="numeric"
                  value={percent}
                  onChange={(e) => {
                    const typed = e.target.value.replace(/\D/g, "").slice(0, 3);
                    setSplit(percents.map((old, at) => (at === i ? typed : old)));
                  }}
                  className={`${INPUT} pr-7! pl-2! text-right tabular-nums`}
                />
                <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-muted">
                  %
                </span>
              </span>
              <span className="min-w-14 text-right font-semibold tabular-nums">
                {total === 100 ? formatMinor(amounts[i], currency) : "…"}
              </span>
            </li>
          );
        })}
      </ol>

      {problem && (
        <p role="status" className="px-1 text-muted">
          {problem}
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {night.is_host ? (
        <div>
          <button
            type="button"
            disabled={busy || Boolean(problem) || known.length < places}
            onClick={() =>
              run(async () => {
                await onGiven(
                  await send<Night>("PUT", `/sessions/${night.id}/prizes`, {
                    prizes: winners.map((user_id, i) => ({ user_id, amount: amounts[i] })),
                  }),
                );
              })
            }
            className={`${PRIMARY} w-full`}
          >
            Give out {formatMinor(pot, currency)}
          </button>
          <p className="mt-3 px-1 text-[15px] text-muted">
            The winners cash out with their prize and everybody else with nothing. After that you
            can close the night.
          </p>
        </div>
      ) : (
        <p className="px-1 text-[15px] text-muted">
          Try out what everybody would get. The host decides, and gives out the prizes.
        </p>
      )}
    </>
  );
}
