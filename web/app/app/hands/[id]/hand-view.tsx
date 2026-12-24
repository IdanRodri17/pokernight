"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

import { ICON, SECONDARY } from "@/lib/button";
import { ChipColors } from "@/lib/chip";
import { shortDay } from "@/lib/day";
import { gameLabel } from "@/lib/games";
import { BOARD_CARD, HandSeat, HandTable, SEAT_CARD } from "@/lib/hand-table";
import { Icon } from "@/lib/icons";
import { formatMinor } from "@/lib/money";
import { clothFor } from "@/lib/palette";
import { PlayingCard } from "@/lib/playing-card";
import { ClothScreen } from "@/lib/screen";
import { ShareImage } from "@/lib/share-image";
import { ScreenState } from "@/lib/states";
import { TAGS } from "@/lib/tags";
import { useApiImage } from "@/lib/use-api-image";

import { type Hand, useHand } from "./hand";
import { StreetOdds } from "./street-odds";

export function HandView({ handId }: { handId: string }) {
  const { hand, table, error, mutate } = useHand(handId);

  if (!hand) {
    return (
      <ScreenState
        error={error}
        missing="This hand doesn't exist, or it isn't yours to see."
        back={{ href: "/app", label: "Your tables" }}
        onRetry={() => mutate()}
      />
    );
  }

  const winners = hand.players.filter((p) => p.won);
  return (
    <ChipColors ids={(table?.members ?? []).map((m) => m.user_id)}>
      <ClothScreen
        cloth={clothFor(hand.group_id ?? "personal")}
        title={
          winners.length > 1 ? (
            "Split pot"
          ) : winners.length === 1 ? (
            <>
              <bdi>{winners[0].name}</bdi> won
            </>
          ) : (
            "A hand"
          )
        }
        subtitle={[
          hand.game_type !== "holdem" && gameLabel(hand.game_type),
          table?.name ?? hand.location,
          shortDay(hand.created_at),
        ]
          .filter(Boolean)
          .join(" · ")}
        back={
          table
            ? { href: `/app/groups/${table.id}?tab=hands`, label: "Back to the table" }
            : { href: "/app/me/media", label: "Your hands" }
        }
        action={<EditLink hand={hand} />}
        top={
          <HandTable
            board={hand.board.map((card) => (
              <PlayingCard key={card} card={card} width={BOARD_CARD} />
            ))}
            pot={hand.pot !== null && formatMinor(hand.pot, hand.currency)}
            // The winner on top; the others stay in order.
            seats={[...hand.players]
              .sort((a, b) => Number(b.won) - Number(a.won))
              .map((player, i) => (
                <HandSeat
                  key={i}
                  id={player.user_id}
                  name={player.name}
                  made={player.hand_description}
                  won={player.won}
                >
                  {player.hole_cards.length > 0 ? (
                    player.hole_cards.map((card) => (
                      <PlayingCard key={card} card={card} width={SEAT_CARD} />
                    ))
                  ) : (
                    <span className="text-sm opacity-80">Didn&apos;t show</span>
                  )}
                </HandSeat>
              ))}
          />
        }
      >
        {(hand.tags.length > 0 || hand.notes) && (
          <section className="rounded-3xl bg-panel p-5">
            {hand.tags.length > 0 && (
              <h2 className="text-lg font-semibold tracking-tight">
                {hand.tags.map((tag) => TAGS[tag] ?? tag).join(", ")}
              </h2>
            )}
            {hand.notes && (
              <p dir="auto" className="text-[15px] wrap-anywhere whitespace-pre-line text-muted">
                {hand.notes}
              </p>
            )}
          </section>
        )}
        <StreetOdds players={hand.players} badBeat={hand.bad_beat} />
        <SharePicture handId={hand.id} />
        {hand.session_id && table && (
          <Link href={`/app/sessions/${hand.session_id}`} className={SECONDARY}>
            See the whole night
          </Link>
        )}
      </ClothScreen>
    </ChipColors>
  );
}

/** Only whoever logged a hand can change it. */
function EditLink({ hand }: { hand: Hand }) {
  const { data: session } = useSession();
  return (
    hand.logged_by === session?.user?.id && (
      <Link href={`/app/hands/${hand.id}/edit`} aria-label="Change this hand" className={ICON}>
        <Icon name="pencil" size={22} />
      </Link>
    )
  );
}

function SharePicture({ handId }: { handId: string }) {
  const image = useApiImage(`/hands/${handId}/card-image`);
  return (
    <ShareImage
      image={image}
      fileName={`poker-hand-${handId}.png`}
      alt="A picture of this hand"
      label="Share this hand"
    />
  );
}
