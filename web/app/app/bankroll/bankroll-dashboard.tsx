"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";

import { apiFetch } from "@/lib/api";
import { QUIET, SECONDARY, SMALL } from "@/lib/button";
import { shortDay } from "@/lib/day";
import { Icon } from "@/lib/icons";
import { currencySymbol } from "@/lib/money";
import { Name } from "@/lib/name";
import { BigNet, Net } from "@/lib/net";
import { clothFor } from "@/lib/palette";
import { type Range, RangeToggle } from "@/lib/range-toggle";
import { recapYear } from "@/lib/recap-year";
import { Screen } from "@/lib/screen";
import { Segments } from "@/lib/segments";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { Tile, Tiles } from "@/lib/tile";
import { useAction, useApi } from "@/lib/use-api";

import { RecapCard } from "../recap/recap-card";
import { BankrollGraph } from "./bankroll-graph";

type Place = { location: string; net: number; count: number };
type Game = {
  date: string;
  title: string | null;
  location: string;
  group_id: string | null; // null for a game logged by hand
  net: number;
  ref_id: string;
};
type Summary = {
  currency: string;
  currencies: string[];
  total_net: number;
  sessions_count: number;
  win_rate: number | null;
  avg_session: number | null;
  biggest_win: number | null;
  biggest_loss: number | null;
  hours: number | null;
  hourly_rate: number | null;
  by_location: Place[];
  series: { date: string; cumulative_net: number }[];
  timeline: Game[];
};

const SHORT_LIST = 8;

/** Everything I ever won or lost, at my tables and elsewhere. */
export function Bankroll() {
  const [range, setRange] = useState<Range>("all");
  const [currency, setCurrency] = useState<string | null>(null); // null: the server picks
  const query = `range=${range}${currency ? `&currency=${currency}` : ""}`;
  const { data: money, error } = useApi<Summary>(`/me/bankroll?${query}`, {
    keepPreviousData: true,
  });

  return (
    <Screen
      wide
      tab="money"
      title="Money"
      action={
        <Link href="/app/bankroll/new" className={SMALL}>
          <Icon name="plus" size={18} /> Add a game
        </Link>
      }
    >
      {error && <ErrorNote>{error.message}</ErrorNote>}
      {!money ? (
        !error && <Loading />
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:*:flex-1">
            <RangeToggle range={range} onChange={setRange} />
            {money.currencies.length > 1 && (
              <Segments
                label="Currency"
                options={money.currencies.map((c) => ({
                  key: c,
                  label: `${currencySymbol(c).trim()} ${c}`,
                }))}
                value={money.currency}
                onChange={setCurrency}
              />
            )}
          </div>
          {money.sessions_count === 0 ? (
            <Empty title={range === "all" ? "No games yet" : "No games in this period"}>
              Nights at your tables are counted here once they&apos;re closed. Played somewhere
              else? Add that game yourself.
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-10">
              <Totals money={money} />
              <div className="flex flex-col gap-8">
                <Places places={money.by_location} currency={money.currency} />
                <Games games={money.timeline} currency={money.currency} query={query} />
              </div>
            </div>
          )}
        </>
      )}
    </Screen>
  );
}

function Totals({ money }: { money: Summary }) {
  const { currency, sessions_count: games } = money;
  const net = (amount: number | null) =>
    amount === null ? "None" : <Net amount={amount} currency={currency} />;
  return (
    <section className="flex flex-col gap-5">
      <div className="px-1">
        <BigNet amount={money.total_net} currency={currency} />
        <p className="mt-2 text-muted">
          in {games} {games === 1 ? "game" : "games"}
        </p>
      </div>
      <BankrollGraph series={money.series} currency={currency} />
      <Tiles>
        <Tile label="Games won">
          {money.win_rate === null ? "None" : `${Math.round(money.win_rate * 100)}%`}
        </Tile>
        <Tile label="On average">{net(money.avg_session)}</Tile>
        <Tile label="Best night">{net(money.biggest_win)}</Tile>
        <Tile label="Worst night">{net(money.biggest_loss)}</Tile>
        {money.hours !== null && (
          <>
            <Tile label="Hours logged">{money.hours}</Tile>
            <Tile label="Per hour">{net(money.hourly_rate)}</Tile>
          </>
        )}
      </Tiles>
      <RecapCard year={recapYear()} line="Your best night, and a picture to share" />
    </section>
  );
}

function Places({ places, currency }: { places: Place[]; currency: string }) {
  if (places.length < 2) return null; // the total says it all
  const most = Math.max(...places.map((p) => Math.abs(p.net)), 1);
  return (
    <section>
      <h2 className="mb-1 font-semibold">Where you play</h2>
      <ul>
        {places.map((p) => (
          <li key={p.location} className="py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                <bdi className="font-medium">{p.location}</bdi>{" "}
                <span className="text-sm text-muted">
                  {p.count} {p.count === 1 ? "game" : "games"}
                </span>
              </span>
              <Net amount={p.net} currency={currency} />
            </div>
            <div aria-hidden className="mt-2 h-1.5 rounded-full bg-panel">
              <div
                className={`h-full min-w-1.5 rounded-full ${p.net < 0 ? "bg-down" : "bg-up"}`}
                style={{ width: `${(100 * Math.abs(p.net)) / most}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Games({ games, currency, query }: { games: Game[]; currency: string; query: string }) {
  const { data: session } = useSession();
  const { run, busy, error } = useAction();
  const [all, setAll] = useState(false);
  const shown = all ? games : games.slice(0, SHORT_LIST);

  // The file needs the login token, so it can't be a plain link.
  async function download() {
    const res = await apiFetch(`/me/bankroll/export.csv?${query}`, session?.accessToken);
    if (!res.ok) throw new Error("Couldn't get the file. Try again.");
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `pokernight-${currency}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-semibold">Results</h2>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(download)}
          aria-label="Download as a spreadsheet"
          className={`${QUIET} -mr-3`}
        >
          <Icon name="download" size={18} /> Download
        </button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <ul className="-mx-2">
        {shown.map((g) => (
          <li key={g.ref_id}>
            <Link
              href={g.group_id ? `/app/sessions/${g.ref_id}` : `/app/bankroll/${g.ref_id}/edit`}
              className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-panel"
            >
              <span
                className="grid size-10 place-items-center rounded-2xl bg-raised"
                style={g.group_id ? { background: clothFor(g.group_id).background } : undefined}
              >
                <Icon name={g.group_id ? "tables" : "pencil"} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <Name className="font-medium">{g.title || g.location}</Name>
                <span className="block truncate text-sm text-muted">
                  {g.title && (
                    <>
                      <bdi>{g.location}</bdi>,{" "}
                    </>
                  )}
                  {shortDay(g.date)}
                </span>
              </span>
              <Net amount={g.net} currency={currency} />
            </Link>
          </li>
        ))}
      </ul>
      {games.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className={`${SECONDARY} mt-2 w-full`}>
          Show all {games.length}
        </button>
      )}
    </section>
  );
}
