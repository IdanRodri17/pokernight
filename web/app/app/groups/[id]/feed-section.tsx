"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { formatMinor } from "@/lib/money";

type FeedEvent = {
  id: string;
  type: string;
  payload: {
    hand_id?: string;
    winner_name?: string | null;
    winning_hand?: string | null;
    pot?: number | null;
  };
  created_at: string;
};

function HandLogged({ e, currency }: { e: FeedEvent; currency: string }) {
  const p = e.payload;
  return (
    <Link
      href={p.hand_id ? `/app/hands/${p.hand_id}` : "#"}
      className="flex items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
    >
      <span className="min-w-0">
        <span className="truncate">
          🃏 {p.winner_name ? `${p.winner_name} won a hand` : "A hand was logged"}
          {p.winning_hand ? (
            <span className="text-neutral-400"> · {p.winning_hand}</span>
          ) : null}
        </span>
        {p.pot != null && (
          <span className="mt-0.5 block text-xs text-neutral-500">
            pot {formatMinor(p.pot, currency)}
          </span>
        )}
      </span>
      <span className="shrink-0 text-xs text-neutral-500">{e.created_at.slice(0, 10)}</span>
    </Link>
  );
}

export function FeedSection({ groupId, currency }: { groupId: string; currency: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const [events, setEvents] = useState<FeedEvent[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/groups/${groupId}/feed`, token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setEvents(body);
      setError("");
    } else {
      setEvents([]);
      setError(apiError(body, "Couldn't load the feed"));
    }
  }, [token, groupId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-neutral-400">Activity</h2>
      {error ? (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      ) : events === null ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : events.length === 0 ? (
        <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
          Nothing yet — logged hands and results show up here.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {events.map((e) => (
            <li key={e.id}>
              {e.type === "hand_logged" ? (
                <HandLogged e={e} currency={currency} />
              ) : (
                <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 text-sm text-neutral-400">
                  {e.type}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
