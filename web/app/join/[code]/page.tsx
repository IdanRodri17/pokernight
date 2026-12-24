import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { auth } from "@/auth";
import { withCallback } from "@/lib/after-login";
import { PRIMARY, SECONDARY } from "@/lib/button";
import { Chip, EmptySeat, Logo } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { linkPreview } from "@/lib/link-preview";
import { clothFor } from "@/lib/palette";
import type { Person } from "@/lib/people";
import { CrowdChip, PokerTable, SEAT_CHIP, type TableSeat } from "@/lib/poker-table";
import { ClothScreen } from "@/lib/screen";
import { MAX_SEATS, fitIn } from "@/lib/seats";

import { JoinButton } from "./join-button";

type Invite = { group_id: string; group_name: string; host: Person | null; member_count: number };
type Props = { params: Promise<{ code: string }> };

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

/** Used by the page and by its link preview; `cache` makes that one request. */
const loadInvite = cache(async (code: string): Promise<Invite | null> => {
  const res = await fetch(`${API_URL}/invites/${encodeURIComponent(code)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`The API answered an invite with ${res.status}`);
  return res.json();
});

const playerCount = (n: number) => (n === 1 ? "1 player so far" : `${n} players`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invite = await loadInvite((await params).code);
  if (!invite) return { title: "Invite not found" };
  return {
    ...linkPreview(
      `There's a seat for you at ${invite.group_name}`,
      `${invite.host ? `${invite.host.display_name} invited you` : "You're invited"} to a home poker table. ${playerCount(invite.member_count)}.`,
    ),
    robots: { index: false }, // an invite is for the people it was sent to
  };
}

export default async function JoinPage({ params }: Props) {
  const { code } = await params;
  const [invite, session] = await Promise.all([loadInvite(code), auth()]);
  if (!invite) notFound();
  const { group_id, group_name, host } = invite;
  const thisPage = `/join/${encodeURIComponent(code)}`;

  return (
    <ClothScreen
      cloth={clothFor(group_id)}
      title={
        <Link href="/" className="flex w-fit items-center gap-2.5">
          <Logo size={34} /> PokerNight
        </Link>
      }
      top={<WaitingTable invite={invite} />}
    >
      <div className="mx-auto flex w-full max-w-sm flex-col gap-6 lg:my-auto">
        <div>
          <h2 className="text-[28px] leading-tight font-bold tracking-tight text-balance break-words">
            {host ? (
              <>
                <bdi>{host.display_name}</bdi> saved you a seat
              </>
            ) : (
              "There's a seat for you"
            )}
          </h2>
          <p className="mt-2 break-words text-muted">
            <bdi className="text-ivory">{group_name}</bdi> plays with PokerNight. Everybody sees who
            bought in for what, and at the end of the night who pays whom.
          </p>
        </div>
        {session?.user ? (
          <JoinButton code={code} name={session.user.name ?? session.user.email ?? "yourself"} />
        ) : (
          <div className="flex flex-col gap-3">
            <Link href={withCallback("/signup", thisPage)} className={PRIMARY}>
              Take your seat
            </Link>
            <Link href={withCallback("/login", thisPage)} className={SECONDARY}>
              I already have an account
            </Link>
          </div>
        )}
      </div>
    </ClothScreen>
  );
}

/** Their table, with the free seat in front. Only the host has a name here: anybody
 *  who gets hold of the link can open this page. */
function WaitingTable({ invite }: { invite: Invite }) {
  const { group_id, group_name, host, member_count } = invite;
  const others = Array.from({ length: member_count - (host ? 1 : 0) }, (_, i) => i);
  const { seated, standing } = fitIn(others, MAX_SEATS - (host ? 2 : 1));

  const seats: TableSeat[] = [
    { key: "you", chip: <EmptySeat size={SEAT_CHIP} />, label: "Your seat" },
    ...seated.map((i) => ({
      key: `player-${i}`,
      chip: (
        <span
          className="grid place-items-center rounded-full bg-black/35 text-ivory/75"
          style={{ width: SEAT_CHIP, height: SEAT_CHIP }}
        >
          <Icon name="you" className="size-[7cqw]" />
        </span>
      ),
      label: null,
    })),
  ];
  if (standing > 0) {
    seats.push({ key: "more", chip: <CrowdChip count={standing} />, label: null });
  }
  if (host) {
    // Across the table when there are few of them, among the others when there are many.
    seats.splice(Math.ceil(seats.length / 2), 0, {
      key: "host",
      chip: <Chip id={host.user_id} name={host.display_name} size={SEAT_CHIP} />,
      label: <bdi className="max-w-full truncate">{host.display_name}</bdi>,
    });
  }

  return (
    <div
      role="img"
      aria-label={`A poker table with ${member_count === 1 ? "one player" : `${member_count} players`} and a free seat`}
    >
      <PokerTable felt={clothFor(group_id).felt} seats={seats}>
        <span
          dir="auto"
          className="line-clamp-3 max-w-full text-[6cqw] leading-tight font-bold break-words"
        >
          {group_name}
        </span>
        <span className="mt-1 text-[max(13px,3.9cqw)] text-ivory/85">
          {playerCount(member_count)}
        </span>
      </PokerTable>
    </div>
  );
}
