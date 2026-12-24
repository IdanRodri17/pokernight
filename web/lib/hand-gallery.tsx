import Link from "next/link";

import { shortDay } from "@/lib/day";
import { gameLabel } from "@/lib/games";
import { formatMinor } from "@/lib/money";
import { clothFor } from "@/lib/palette";
import { CardRow } from "@/lib/playing-card";
import { TAGS } from "@/lib/tags";

export type HandSummary = {
  id: string;
  group_id: string | null;
  game_type: string;
  board: string[];
  pot: number | null;
  currency: string; // of this hand: a personal folder can mix currencies
  tags: string[];
  winning_hand: string | null;
  winner_name: string | null;
  location: string | null;
  created_at: string;
};

/** Hands as they lay on the table: the board on its cloth, and how it ended below. */
export function HandGallery({ hands }: { hands: HandSummary[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {hands.map((hand) => (
        <li key={hand.id}>
          <HandTile hand={hand} />
        </li>
      ))}
    </ul>
  );
}

function HandTile({ hand }: { hand: HandSummary }) {
  const { winner_name: winner, winning_hand: made } = hand;
  const pot = hand.pot !== null && formatMinor(hand.pot, hand.currency);
  const cloth = clothFor(hand.group_id ?? "personal");
  return (
    <Link
      href={`/app/hands/${hand.id}`}
      className="block overflow-hidden rounded-3xl bg-panel transition hover:brightness-110 active:scale-[0.985]"
    >
      <span
        className="cloth flex justify-center px-4 py-5"
        style={{ "--cloth": cloth.background } as React.CSSProperties}
      >
        <CardRow cards={hand.board} width={46} />
      </span>
      <span className="block px-4 py-3">
        <span className="block truncate font-medium">{made ?? "A hand"}</span>
        <span className="block truncate text-sm text-muted">
          {winner && (
            <>
              <bdi>{winner}</bdi>
              {winner !== "Split pot" && " won"}
              {pot && ` ${pot}`}
              {" · "}
            </>
          )}
          {[
            !winner && pot,
            hand.game_type !== "holdem" && gameLabel(hand.game_type),
            hand.location,
            shortDay(hand.created_at),
            ...hand.tags.map((tag) => TAGS[tag] ?? tag),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </Link>
  );
}
