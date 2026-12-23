import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { auth } from "@/auth";
import { withCallback } from "@/lib/after-login";
import { FELT, FELT_INSET, RAIL } from "@/lib/felt";
import { linkPreview } from "@/lib/link-preview";

import { JoinButton } from "./join-button";

type Invite = { group_name: string; host_name: string | null; member_count: number };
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
  if (!invite) return { title: "Invite not found · PokerNight" };
  return {
    ...linkPreview(
      `Join ${invite.group_name} on PokerNight`,
      `${invite.host_name ? `${invite.host_name} invited you` : "You're invited"} to a home poker group. ${playerCount(invite.member_count)}.`,
    ),
    robots: { index: false }, // an invite is for the people it was sent to
  };
}

export default async function JoinPage({ params }: Props) {
  const { code } = await params;
  const [invite, session] = await Promise.all([loadInvite(code), auth()]);
  if (!invite) notFound();
  const thisPage = `/join/${encodeURIComponent(code)}`;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <div className="rounded-3xl p-1.5 shadow-xl" style={{ background: RAIL }}>
        <div
          className="flex flex-col items-center gap-2 rounded-[1.3rem] px-6 py-10 text-center"
          style={{ background: FELT, boxShadow: FELT_INSET }}
        >
          <div className="text-4xl">🃏</div>
          <p className="mt-2 max-w-full text-sm text-emerald-100/80">
            {invite.host_name ? (
              <>
                <bdi className="font-semibold text-white">{invite.host_name}</bdi> invited you to
              </>
            ) : (
              "You're invited to"
            )}
          </p>
          <h1 className="max-w-full text-2xl font-bold tracking-tight break-words" dir="auto">
            {invite.group_name}
          </h1>
          <p className="text-sm text-emerald-100/60">{playerCount(invite.member_count)}</p>
        </div>
      </div>

      {session?.user ? (
        <JoinButton code={code} name={session.user.name ?? session.user.email ?? "you"} />
      ) : (
        <div className="flex flex-col gap-3">
          <Link
            href={withCallback("/signup", thisPage)}
            className="rounded-lg bg-emerald-500 px-4 py-3 text-center text-sm font-semibold text-black transition hover:bg-emerald-400"
          >
            Create an account to join
          </Link>
          <Link
            href={withCallback("/login", thisPage)}
            className="rounded-lg border border-neutral-700 px-4 py-3 text-center text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
          >
            I already have an account
          </Link>
          <p className="mt-1 text-center text-sm text-neutral-500">
            PokerNight runs your home game: buy-ins, who owes whom, and a leaderboard
            that remembers everything.
          </p>
        </div>
      )}
    </main>
  );
}
