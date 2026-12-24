"use client";

import { useState } from "react";

import { ON_CLOTH, SECONDARY } from "@/lib/button";
import { DealPicker, DealTable } from "@/lib/deal-table";
import { GameChoice } from "@/lib/games";
import { renumber, seatName } from "@/lib/hand-table";
import { Icon } from "@/lib/icons";
import { type Odds, oddsPath, percent } from "@/lib/odds";
import { clothFor } from "@/lib/palette";
import { ClothScreen } from "@/lib/screen";
import { ErrorNote, ScreenState } from "@/lib/states";
import { useApi } from "@/lib/use-api";
import { useDeal } from "@/lib/use-deal";
import { type Me, useMe } from "@/lib/use-me";
import { WhoSheet } from "@/lib/who-sheet";

import { PotOdds } from "./pot-odds";

const BACK = { href: "/app/me/media", label: "Your hands" };
const NO_CARDS = { board: [], hands: [[], []] };
const FIRST_CARD = { row: 0, index: 0 };

export function OddsCalculator() {
  const { data: me, error, mutate } = useMe();
  if (!me) {
    return (
      <ScreenState
        error={error}
        missing="Your account doesn't exist any more."
        back={BACK}
        onRetry={() => mutate()}
      />
    );
  }
  return <Calculator me={me} />;
}

/** How likely everybody is to win, card by card. A hand nobody knows plays any cards. */
function Calculator({ me }: { me: Me }) {
  const mine = { id: me.id as string | null, name: me.display_name };
  const [seats, setSeats] = useState([mine, { id: null, name: seatName(1) }]);
  const [naming, setNaming] = useState<number | null>(null);
  const deal = useDeal(NO_CARDS, { first: FIRST_CARD });

  const path = oddsPath(deal.game, deal.table);
  const { data, error, isLoading } = useApi<Odds>(path, {
    keepPreviousData: true,
    revalidateOnFocus: false,
    revalidateIfStale: false, // the same cards have the same odds
  });
  // The last numbers stay, dimmed, until those for the new cards are there.
  const fresh = path !== null && !isLoading && !error;
  const odds =
    deal.used.size > 0 && !error && data?.seats.length === seats.length ? data : undefined;
  const finished = fresh && deal.table.board.length === 5 && odds?.margin === 0;

  function startOver() {
    deal.replace(NO_CARDS, FIRST_CARD);
    setSeats([mine, { id: null, name: seatName(1) }]);
  }

  return (
    <ClothScreen
      cloth={clothFor("personal")}
      title="Who's ahead?"
      subtitle={<GameChoice game={deal.game} onChange={deal.changeGame} />}
      back={BACK}
      pinned={deal.slot !== null}
      top={
        <DealTable
          deal={deal}
          seats={seats.map((seat, i) => {
            const { made, outs, equity } = odds?.seats[i] ?? {};
            const unknown = deal.table.hands[i].length === 0;
            return {
              ...seat,
              made: unknown ? "Any cards" : fresh ? withOuts(made, outs) : null,
              won: finished && equity !== undefined && equity > 0,
              chance: equity ?? null,
              stale: !fresh,
              onName: () => setNaming(i),
            };
          })}
        >
          {!deal.full && (
            <button
              type="button"
              onClick={() => {
                setSeats([...seats, { id: null, name: seatName(seats.length) }]);
                deal.replace({ ...deal.table, hands: [...deal.table.hands, []] }, deal.slot);
              }}
              className={`${ON_CLOTH} self-center`}
            >
              <Icon name="plus" size={18} /> Add a player
            </button>
          )}
        </DealTable>
      }
    >
      {error && <ErrorNote>{error.message}</ErrorNote>}
      {deal.slot ? (
        <DealPicker deal={deal} names={seats.map((seat) => seat.name)} />
      ) : (
        <>
          {!error && (
            <Verdict
              who={seats[0].id === me.id ? null : seats[0].name}
              odds={fresh ? odds : undefined}
              waiting={isLoading}
              finished={finished}
            />
          )}
          {!finished && (
            <PotOdds currency={me.currency} chance={fresh ? odds?.seats[0].equity : undefined} />
          )}
          <button type="button" onClick={startOver} className={SECONDARY}>
            Start over
          </button>
        </>
      )}

      {naming !== null && (
        <WhoSheet
          people={[]}
          name={seats[naming].name === seatName(naming) ? "" : seats[naming].name}
          onPick={({ name }) => {
            setSeats(seats.map((seat, i) => (i === naming ? { id: null, name } : seat)));
            setNaming(null);
          }}
          onRemove={
            seats.length > 2
              ? () => {
                  setSeats(renumber(seats.filter((_, i) => i !== naming)));
                  deal.removeHand(naming);
                  setNaming(null);
                }
              : undefined
          }
          onClose={() => setNaming(null)}
        />
      )}
    </ClothScreen>
  );
}

const withOuts = (made?: string | null, outs?: number | null) =>
  [made, outs && `${outs} ${outs === 1 ? "out" : "outs"}`].filter(Boolean).join(", ") || null;

/** What it means for the first player, in words. */
function Verdict({
  who,
  odds,
  waiting,
  finished,
}: {
  who: string | null; // null for me
  odds?: Odds;
  waiting: boolean;
  finished: boolean;
}) {
  const [first, ...others] = odds?.seats ?? [];
  const name = <bdi>{who}</bdi>;
  return (
    <div aria-live="polite">
      <h2 className="text-2xl font-bold tracking-tight">
        {waiting ? (
          "Working it out…"
        ) : !first ? (
          "Not enough cards yet"
        ) : !finished ? (
          <>
            {who ? <>{name} is</> : "You're"} {percent(first.equity)} to win
          </>
        ) : first.equity === 1 ? (
          who ? <>{name} wins</> : "You win"
        ) : first.equity > 0 ? (
          "They split the pot"
        ) : (
          who ? <>{name} loses</> : "You lose"
        )}
      </h2>
      <p className="mt-0.5 text-muted">
        {waiting
          ? "Dealing the rest of the board thousands of times."
          : !odds
            ? "It takes all of your cards, and a whole flop if there is one."
            : finished
              ? `The board is complete, against ${others.length === 1 ? "one hand" : `${others.length} hands`}.`
              : howSure(odds)}
      </p>
    </div>
  );
}

function howSure({ deals, margin }: Odds): string {
  const count = deals.toLocaleString("en");
  return margin === 0
    ? `Exact: that's every way the board can end, all ${count} of them.`
    : `From ${count} random deals, give or take ${(margin * 100).toFixed(1)} points.`;
}
