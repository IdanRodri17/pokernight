"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { CardChip } from "@/lib/card-editor";
import { formatMinor } from "@/lib/money";

const TAG_LABELS: Record<string, string> = {
  bad_beat: "Bad beat",
  hero_call: "Hero call",
  bluff: "Bluff",
};

type HandPlayer = { name: string; hole_cards: string[]; won: boolean };
type Hand = {
  id: string;
  group_id: string;
  currency: string;
  session_id: string | null;
  board: string[];
  pot: number | null;
  tags: string[];
  notes: string | null;
  created_at: string;
  players: HandPlayer[];
};

export function HandView({ handId }: { handId: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const [hand, setHand] = useState<Hand | null>(null);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/hands/${handId}`, token);
    if (res.ok) setHand(await res.json());
    else if (res.status === 404) setNotFound(true);
  }, [token, handId]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">This hand doesn&apos;t exist or isn&apos;t yours.</p>
        <Link href="/app" className="text-sm text-emerald-400 hover:underline">
          ← Back to your groups
        </Link>
      </main>
    );
  }

  if (!hand) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
        <p className="text-sm text-neutral-600">Loading…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link
        href={`/app/groups/${hand.group_id}`}
        className="text-sm text-neutral-500 hover:text-neutral-300"
      >
        ← Back to the group
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">🃏 Hand</h1>
        <span className="text-xs text-neutral-500">{hand.created_at.slice(0, 10)}</span>
      </div>

      {hand.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {hand.tags.map((t) => (
            <span
              key={t}
              className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300"
            >
              {TAG_LABELS[t] ?? t}
            </span>
          ))}
        </div>
      )}

      <section className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">Board</h2>
        <div className="flex flex-wrap gap-2">
          {hand.board.map((c, i) => (
            <CardChip key={i} card={c} />
          ))}
        </div>
        {hand.pot !== null && (
          <p className="mt-3 text-sm text-neutral-400">
            Pot{" "}
            <span className="font-semibold text-neutral-200">
              {formatMinor(hand.pot, hand.currency)}
            </span>
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-400">Players</h2>
        {hand.players.map((p, i) => (
          <div
            key={i}
            className={`rounded-xl border p-4 ${
              p.won
                ? "border-emerald-700/50 bg-emerald-500/5"
                : "border-neutral-800 bg-neutral-900/40"
            }`}
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="font-medium">{p.name}</span>
              {p.won && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                  Won
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {p.hole_cards.length === 0 && (
                <span className="text-sm text-neutral-600">hole cards unknown</span>
              )}
              {p.hole_cards.map((c, ci) => (
                <CardChip key={ci} card={c} />
              ))}
            </div>
          </div>
        ))}
      </section>

      {hand.notes && (
        <section>
          <h2 className="mb-1 text-sm font-semibold text-neutral-400">Notes</h2>
          <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-sm text-neutral-300">
            {hand.notes}
          </p>
        </section>
      )}
    </main>
  );
}
