"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";

import { apiFetch } from "@/lib/api";
import { formatMinor } from "@/lib/money";
import { useApi } from "@/lib/use-api";

type SessionSummary = {
  id: string;
  title: string | null;
  played_on: string;
  status: string;
  player_count: number;
  total_buy_ins: number;
};

export function SessionsSection({
  groupId,
  currency,
}: {
  groupId: string;
  currency: string;
}) {
  const { data } = useSession();
  const token = data?.accessToken;
  const router = useRouter();
  const { data: sessions, error } = useApi<SessionSummary[]>(`/groups/${groupId}/sessions`);
  const [creating, setCreating] = useState(false);

  async function newSession() {
    setCreating(true);
    const res = await apiFetch(`/groups/${groupId}/sessions`, token, {
      method: "POST",
      body: JSON.stringify({}),
    });
    setCreating(false);
    if (res.ok) {
      const s = await res.json();
      router.push(`/app/sessions/${s.id}`);
    }
  }

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-400">Sessions</h2>
        <button
          onClick={newSession}
          disabled={creating}
          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
        >
          + New session
        </button>
      </div>
      {error ? (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error.message}
        </p>
      ) : !sessions ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : sessions.length === 0 ? (
        <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
          No sessions yet — start one when you sit down to play.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link
                href={`/app/sessions/${s.id}`}
                className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
              >
                <span>
                  <span className="font-medium">{s.title || s.played_on}</span>
                  <span className="ml-2 text-xs text-neutral-500">
                    {s.player_count} players · {formatMinor(s.total_buy_ins, currency)}
                  </span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    s.status === "open"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-neutral-700/40 text-neutral-400"
                  }`}
                >
                  {s.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
