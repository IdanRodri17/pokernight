"use client";

import Link from "next/link";
import { useState } from "react";

import { SMALL } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { shortDay } from "@/lib/day";
import { currencySymbol, netLabel } from "@/lib/money";
import { Name } from "@/lib/name";
import { clothFor, HOUSE_CLOTH } from "@/lib/palette";
import { ClothScreen, Screen } from "@/lib/screen";
import { Segments } from "@/lib/segments";
import { ShareImage } from "@/lib/share-image";
import { Empty, ScreenState } from "@/lib/states";
import { Toggle } from "@/lib/toggle";
import { useApi } from "@/lib/use-api";
import { useApiImage } from "@/lib/use-api-image";
import { type Me, useMe } from "@/lib/use-me";
import { WinnerCard } from "@/lib/winner-card";

import { MonthBars } from "./month-bars";
import type { Recap } from "./recap";

const BACK = { href: "/app/bankroll", label: "Your money" };

/** One player's year, on the cloth of the table they sat at most. */
export function RecapScreen({ year }: { year: number }) {
  const [currency, setCurrency] = useState<string | null>(null); // null: the server picks
  // While another year or currency is on its way, the last one stays on the screen.
  const {
    data: recap,
    error,
    mutate,
  } = useApi<Recap>(`/me/recap?year=${year}${currency ? `&currency=${currency}` : ""}`, {
    keepPreviousData: true,
  });
  const { data: me, error: meError } = useMe();
  const isLast = recap?.year !== year || (currency !== null && recap.currency !== currency);

  if (!recap || !me || (error && isLast)) {
    return (
      <ScreenState
        error={error ?? meError}
        missing="This year isn't available."
        back={BACK}
        onRetry={() => mutate()}
      />
    );
  }

  const otherYears = recap.years.filter((y) => y !== recap.year);
  const years = otherYears.length > 0 && (
    <nav aria-label="Other years" className="flex flex-wrap justify-center gap-2">
      {otherYears.map((y) => (
        <Link key={y} href={`/app/recap?year=${y}`} className={SMALL}>
          {y}
        </Link>
      ))}
    </nav>
  );

  if (recap.games === 0) {
    return (
      <Screen title={`Your ${recap.year} in poker`} back={BACK}>
        <Empty title={`No games in ${recap.year}`}>
          Nights at your tables are counted here once they&apos;re closed, and so are the games
          you add under Money.
        </Empty>
        {years}
      </Screen>
    );
  }

  const table = recap.usual_table?.group_id;
  const query = `year=${recap.year}&currency=${recap.currency}`;
  return (
    <ClothScreen
      cloth={table ? clothFor(table) : HOUSE_CLOTH}
      title={`Your ${recap.year} in poker`}
      back={BACK}
      top={<Summary recap={recap} me={me} />}
    >
      {recap.currencies.length > 1 && (
        <Segments
          label="Currency"
          options={recap.currencies.map((c) => ({
            key: c,
            label: `${currencySymbol(c).trim()} ${c}`,
          }))}
          value={recap.currency}
          onChange={setCurrency}
        />
      )}
      <MonthBars key={query} months={recap.months} currency={recap.currency} />
      <Share key={`picture ${query}`} year={recap.year} query={query} />
      {years}
    </ClothScreen>
  );
}

function Summary({ recap, me }: { recap: Recap; me: Me }) {
  const { games, wins, net, currency, best_night: best, most_nights_with: friend } = recap;
  return (
    <div className="mx-auto max-w-lg px-5 pt-3 pb-5">
      <WinnerCard
        id={me.id}
        name={me.display_name}
        line={games === 1 ? "1 game" : `${wins} of ${games} games won`}
        result={netLabel(net, currency)}
        won={net > 0}
      />
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 px-1">
        {best && (
          <Fact label="Best night" detail={shortDay(best.date)}>
            {netLabel(best.net, currency)}
          </Fact>
        )}
        {recap.best_run > 1 && <Fact label="Best run">{recap.best_run} wins in a row</Fact>}
        {recap.usual_table && (
          <Fact label="Usual table">
            <Name>{recap.usual_table.name}</Name>
          </Fact>
        )}
        {friend && (
          <Fact
            label="Most nights with"
            detail={friend.nights === 1 ? "1 night" : `${friend.nights} nights`}
          >
            <span className="flex items-center gap-2">
              <Chip id={friend.user_id} name={friend.name} size={26} />
              <Name className="min-w-0">{friend.name}</Name>
            </span>
          </Fact>
        )}
        {recap.hands_logged > 0 && <Fact label="Hands you logged">{recap.hands_logged}</Fact>}
      </dl>
    </div>
  );
}

function Fact({
  label,
  detail,
  children,
}: {
  label: string;
  detail?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-ivory/80">{label}</dt>
      <dd>
        <div className="text-lg leading-snug font-semibold tabular-nums">{children}</div>
        {detail && <div className="text-sm text-ivory/80">{detail}</div>}
      </dd>
    </div>
  );
}

function Share({ year, query }: { year: number; query: string }) {
  const without = useApiImage(`/me/recap/image?${query}&amounts=false`);
  const withAmounts = useApiImage(`/me/recap/image?${query}&amounts=true`);
  // Off to begin with: how much you won is your own business.
  const [amounts, setAmounts] = useState(false);

  // Both at once, so that the switch is instant.
  async function load() {
    await Promise.all([without.load(), withAmounts.load()]);
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="sr-only">Share your year</h2>
      <Toggle checked={amounts} onChange={setAmounts}>
        Show how much
      </Toggle>
      <ShareImage
        image={{ ...(amounts ? withAmounts : without), load }}
        fileName={`my-poker-${year}.png`}
        alt={`Your ${year} in poker, as a picture`}
        label="Share your year"
      />
    </section>
  );
}
