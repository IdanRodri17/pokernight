"use client";

import Link from "next/link";
import { useState } from "react";

import { ON_CLOTH, PRIMARY, SECONDARY, SMALL } from "@/lib/button";
import { DealPicker, DealTable } from "@/lib/deal-table";
import { GameChoice, type GameType } from "@/lib/games";
import { seatName } from "@/lib/hand-table";
import { Icon } from "@/lib/icons";
import { HOUSE_CLOTH } from "@/lib/palette";
import { PhotoButton, PhotoDoubts, ReadingPhoto } from "@/lib/photo";
import { readPhoto } from "@/lib/read-photo";
import { ClothScreen } from "@/lib/screen";
import { ErrorNote } from "@/lib/states";
import { useAction } from "@/lib/use-api";
import { useDeal } from "@/lib/use-deal";
import { useShowdown } from "@/lib/use-showdown";

const NO_CARDS = { board: [], hands: [[], []] };
const FIRST_CARD = { row: 0, index: 0 };

type PhotoReading = {
  community_cards: string[];
  players: { hole_cards: string[] }[];
  photo_quality: { ok: boolean; reasons: string[] } | null;
};

/** For settling an argument at any table, without an account. */
export function WhoWon() {
  const photo = useAction();
  const [doubts, setDoubts] = useState<string[] | null>(null); // about a blurry photo
  const deal = useDeal(NO_CARDS, { first: FIRST_CARD });
  const showdown = useShowdown(deal);

  const names = deal.table.hands.map((_, i) => seatName(i));
  const winners = names.filter((_, i) => showdown.seats[i]?.won);
  const hand = showdown.seats.find((seat) => seat?.won)?.hand_description;

  function readTable(file: File) {
    photo.run(async () => {
      const read = await readPhoto<PhotoReading>("/public/winner", undefined, file);
      deal.replace({ board: read.community_cards, hands: read.players.map((p) => p.hole_cards) });
      setDoubts(read.photo_quality && !read.photo_quality.ok ? read.photo_quality.reasons : null);
    });
  }

  function changeGame(game: GameType) {
    setDoubts(null);
    deal.changeGame(game);
  }

  function startOver() {
    deal.replace(NO_CARDS, FIRST_CARD);
    setDoubts(null);
  }

  return (
    <ClothScreen
      cloth={HOUSE_CLOTH}
      title="Who won?"
      subtitle={<GameChoice game={deal.game} onChange={changeGame} />}
      back={{ href: "/", label: "PokerNight" }}
      pinned={deal.slot !== null && !photo.busy}
      top={
        <DealTable
          deal={deal}
          seats={names.map((name, i) => ({
            name,
            made: showdown.seats[i]?.hand_description,
            won: showdown.seats[i]?.won ?? false,
          }))}
        >
          {!deal.full && (
            <button
              type="button"
              onClick={deal.addHand}
              className={`${ON_CLOTH} self-center`}
            >
              <Icon name="plus" size={18} /> Add a player
            </button>
          )}
        </DealTable>
      }
    >
      {photo.busy ? (
        <ReadingPhoto />
      ) : (
        <>
          {photo.error && <ErrorNote>{photo.error}</ErrorNote>}
          {deal.slot ? (
            <DealPicker deal={deal} names={names}>
              {deal.game === "holdem" && (
                <PhotoButton onPhoto={readTable} className={SMALL}>
                  Use a photo
                </PhotoButton>
              )}
            </DealPicker>
          ) : (
            <>
              {doubts && <PhotoDoubts reasons={doubts} onPhoto={readTable} />}
              {showdown.error && <ErrorNote>{showdown.error.message}</ErrorNote>}
              <div aria-live="polite">
                <h2 className="text-2xl font-bold tracking-tight">
                  {winners.length > 1
                    ? "They split the pot"
                    : winners.length === 1
                      ? `${winners[0]} wins`
                      : showdown.busy
                        ? "Comparing the cards…"
                        : "Not enough cards yet"}
                </h2>
                <p className="mt-0.5 text-muted">
                  {hand ??
                    (showdown.busy
                      ? ""
                      : `It takes a flop, and ${deal.holeCards} cards for at least two players.`)}
                </p>
              </div>
              <button type="button" onClick={startOver} className={SECONDARY}>
                Another hand
              </button>
              {hand && (
                <section className="rounded-3xl bg-panel p-5">
                  <h2 className="text-lg font-semibold tracking-tight">
                    That was a hand to remember
                  </h2>
                  <p className="mt-0.5 text-[15px] text-muted">
                    With an account you can keep it, together with your nights and who owes whom.
                  </p>
                  <Link href="/signup" className={`${PRIMARY} mt-4 w-full`}>
                    Sign up for free
                  </Link>
                </section>
              )}
            </>
          )}
        </>
      )}
    </ClothScreen>
  );
}
