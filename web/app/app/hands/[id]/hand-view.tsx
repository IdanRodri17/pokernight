"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { apiFetch } from "@/lib/api";
import { PlayingCard } from "@/lib/card-editor";
import { formatMinor } from "@/lib/money";

const TAG_LABELS: Record<string, string> = {
  bad_beat: "Bad beat",
  hero_call: "Hero call",
  bluff: "Bluff",
};

type HandPlayer = {
  name: string;
  hole_cards: string[];
  won: boolean;
  hand_description: string | null;
};
type Hand = {
  id: string;
  group_id: string;
  currency: string;
  board: string[];
  pot: number | null;
  tags: string[];
  notes: string | null;
  winning_hand: string | null;
  created_at: string;
  players: HandPlayer[];
};

function Seat({ player }: { player: HandPlayer }) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        player.won
          ? "border-amber-500/50 bg-amber-500/10"
          : "border-neutral-800 bg-neutral-900/50"
      }`}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="font-semibold">{player.name}</span>
        {player.won && <span aria-label="winner">👑</span>}
        {player.hand_description && (
          <span className="ml-auto text-xs text-neutral-400">{player.hand_description}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {player.hole_cards.length === 0 && (
          <span className="text-sm text-neutral-600">hole cards unknown</span>
        )}
        {player.hole_cards.map((c, ci) => (
          <PlayingCard key={ci} card={c} />
        ))}
      </div>
    </div>
  );
}

function Community({
  board,
  pot,
  currency,
}: {
  board: string[];
  pot: number | null;
  currency: string;
}) {
  return (
    <div>
      <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-emerald-300/70">
        Community
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {board.map((c, i) => (
          <PlayingCard key={i} card={c} />
        ))}
      </div>
      {pot !== null && (
        <p className="mt-3 text-center text-sm text-neutral-400">
          Pot{" "}
          <span className="font-semibold text-neutral-200">{formatMinor(pot, currency)}</span>
        </p>
      )}
    </div>
  );
}

function ShareCard({ handId, token }: { handId: string; token?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [canShare, setCanShare] = useState(false);
  const blobRef = useRef<Blob | null>(null);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.canShare === "function");
  }, []);

  // The card-image endpoint is auth-gated, so fetch it with the token and turn
  // the PNG into an object URL the <img>/download link can use.
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  async function generate() {
    if (!token || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/hands/${handId}/card-image`, token);
      if (res.ok) {
        const blob = await res.blob();
        blobRef.current = blob;
        setUrl(URL.createObjectURL(blob));
      } else {
        setError("Couldn't generate the card image.");
      }
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function share() {
    const blob = blobRef.current;
    if (!blob) return;
    const file = new File([blob], `poker-hand-${handId}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Poker hand" });
      } catch {
        /* user dismissed the share sheet */
      }
    }
  }

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-neutral-400">Share card</h2>
      {!url ? (
        <button
          onClick={generate}
          disabled={loading || !token}
          className="w-full rounded-lg border border-neutral-700 px-4 py-3 text-sm font-medium text-neutral-200 transition hover:bg-neutral-900 disabled:opacity-50"
        >
          {loading ? "Rendering…" : "🖼️ Generate shareable card"}
        </button>
      ) : (
        <div className="flex flex-col gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Shareable hand card" className="w-full rounded-xl border border-neutral-800" />
          <div className="flex gap-2">
            <a
              href={url}
              download={`poker-hand-${handId}.png`}
              className="flex-1 rounded-lg border border-neutral-700 px-4 py-2 text-center text-sm font-medium text-neutral-200 transition hover:bg-neutral-900"
            >
              Download
            </a>
            {canShare && (
              <button
                onClick={share}
                className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
              >
                Share
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  );
}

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

  const winners = hand.players.filter((p) => p.won);
  const winnerLabel =
    winners.length > 1 ? "Split pot" : winners.length === 1 ? winners[0].name : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-6 py-10">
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

      {/* Winner banner */}
      {winnerLabel && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-5 text-center">
          <div className="text-3xl">🏆</div>
          <p className="mt-1 text-lg font-bold text-amber-200">{winnerLabel} wins</p>
          {hand.winning_hand && (
            <p className="text-sm text-amber-300/80">{hand.winning_hand}</p>
          )}
        </div>
      )}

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

      {/* Felt table: community sits between the players */}
      <div className="flex flex-col gap-4 rounded-2xl border border-emerald-900/40 bg-emerald-950/30 p-4">
        {hand.players[0] && <Seat key="p0" player={hand.players[0]} />}
        <Community board={hand.board} pot={hand.pot} currency={hand.currency} />
        {hand.players.slice(1).map((p, i) => (
          <Seat key={i + 1} player={p} />
        ))}
      </div>

      <ShareCard handId={handId} token={token} />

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
