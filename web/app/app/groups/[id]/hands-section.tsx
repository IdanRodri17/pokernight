"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { CardChip } from "@/lib/card-editor";
import { gameLabel } from "@/lib/games";
import { formatMinor } from "@/lib/money";

const TAG_LABELS: Record<string, string> = {
  bad_beat: "Bad beat",
  hero_call: "Hero call",
  bluff: "Bluff",
};

type HandSummary = {
  id: string;
  game_type: string;
  board: string[];
  pot: number | null;
  tags: string[];
  winning_hand: string | null;
  player_count: number;
  created_at: string;
};

export function HandsSection({ groupId, currency }: { groupId: string; currency: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const [hands, setHands] = useState<HandSummary[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/groups/${groupId}/hands`, token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setHands(body);
      setError("");
    } else {
      setHands([]);
      setError(apiError(body, "Couldn't load hands"));
    }
  }, [token, groupId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-400">Hands</h2>
        {hands && hands.length > 0 && (
          <Link
            href={`/app/groups/${groupId}/media`}
            className="text-xs text-emerald-400 hover:underline"
          >
            🖼️ Gallery →
          </Link>
        )}
      </div>
      {error ? (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      ) : hands === null ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : hands.length === 0 ? (
        <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
          No hands logged yet — open a session and tap “Log the hand”.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {hands.map((h) => (
            <li key={h.id}>
              <Link
                href={`/app/hands/${h.id}`}
                className="block rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex flex-wrap gap-1">
                    {h.board.map((c, i) => (
                      <CardChip key={i} card={c} />
                    ))}
                  </span>
                  <span className="shrink-0 text-xs text-neutral-500">
                    {h.created_at.slice(0, 10)}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                  {h.game_type !== "holdem" && <span>{gameLabel(h.game_type)} ·</span>}
                  <span>{h.player_count} players</span>
                  {h.winning_hand && <span className="text-amber-300/80">· 🏆 {h.winning_hand}</span>}
                  {h.pot !== null && <span>· pot {formatMinor(h.pot, currency)}</span>}
                  {h.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                    >
                      {TAG_LABELS[t] ?? t}
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
