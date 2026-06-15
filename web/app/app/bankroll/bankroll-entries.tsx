"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { formatMinor } from "@/lib/money";

const CUR = "ILS";

type Entry = {
  id: string;
  played_on: string;
  location: string;
  game_type: string | null;
  stakes: string | null;
  buy_in: number | null;
  cash_out: number | null;
  net: number;
  duration_min: number | null;
  notes: string | null;
};

export function BankrollEntries() {
  const { data } = useSession();
  const token = data?.accessToken;
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch("/me/entries", token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setEntries(body);
      setError("");
    } else {
      setEntries([]);
      setError(apiError(body, "Couldn't load your entries"));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(id: string) {
    const res = await apiFetch(`/me/entries/${id}`, token, { method: "DELETE" });
    if (res.ok) setEntries((prev) => (prev ? prev.filter((e) => e.id !== id) : prev));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Home
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">📈 My Bankroll</h1>
        <Link
          href="/app/bankroll/new"
          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400"
        >
          + Add entry
        </Link>
      </div>

      <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-xs text-neutral-500">
        Your PokerNight group games are counted automatically — add entries here only
        for games played elsewhere.
      </p>

      {error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">Logged elsewhere</h2>
        {entries === null ? (
          <p className="text-sm text-neutral-600">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
            No entries yet — log a game you played outside the app.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {entries.map((e) => (
              <li
                key={e.id}
                className="rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="truncate font-medium">{e.location}</span>
                    <span className="ml-2 text-xs text-neutral-500">{e.played_on}</span>
                  </span>
                  <span
                    className={`shrink-0 text-sm font-semibold ${
                      e.net > 0
                        ? "text-emerald-300"
                        : e.net < 0
                          ? "text-red-300"
                          : "text-neutral-400"
                    }`}
                  >
                    {e.net > 0 ? "+" : ""}
                    {formatMinor(e.net, CUR)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-neutral-600">
                    {[e.game_type, e.stakes].filter(Boolean).join(" · ") || " "}
                  </span>
                  <span className="flex gap-3 text-xs">
                    <Link
                      href={`/app/bankroll/${e.id}/edit`}
                      className="text-neutral-400 transition hover:text-neutral-200"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => remove(e.id)}
                      className="text-red-400/80 transition hover:text-red-400"
                    >
                      Delete
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
