"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { formatMinor, toMinor } from "@/lib/money";

type BuyIn = { id: string; amount: number };
type Player = {
  user_id: string;
  display_name: string;
  buy_ins: BuyIn[];
  buy_in_total: number;
  cash_out: number | null;
  net: number | null;
  confirmed: boolean;
  is_me: boolean;
};
type SessionData = {
  id: string;
  group_id: string;
  currency: string;
  title: string | null;
  played_on: string;
  status: string;
  players: Player[];
  total_buy_ins: number;
  total_cash_outs: number;
  balance: number;
};

export function SessionScreen({ sessionId }: { sessionId: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const [session, setSession] = useState<SessionData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [rebuy, setRebuy] = useState("");
  const [cashout, setCashout] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/sessions/${sessionId}`, token);
    if (res.ok) setSession(await res.json());
    else if (res.status === 404) setNotFound(true);
  }, [token, sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  async function addBuyIn(e: React.FormEvent) {
    e.preventDefault();
    const minor = toMinor(rebuy);
    if (minor === null || minor <= 0) return;
    setBusy(true);
    const res = await apiFetch(`/sessions/${sessionId}/buyins`, token, {
      method: "POST",
      body: JSON.stringify({ amount: minor }),
    });
    setBusy(false);
    if (res.ok) {
      setSession(await res.json());
      setRebuy("");
    }
  }

  async function saveCashOut(e: React.FormEvent) {
    e.preventDefault();
    const minor = toMinor(cashout);
    if (minor === null) return;
    setBusy(true);
    const res = await apiFetch(`/sessions/${sessionId}/cashout`, token, {
      method: "PUT",
      body: JSON.stringify({ amount: minor }),
    });
    setBusy(false);
    if (res.ok) {
      setSession(await res.json());
      setCashout("");
    }
  }

  async function removeBuyIn(id: string) {
    const res = await apiFetch(`/buyins/${id}`, token, { method: "DELETE" });
    if (res.ok) setSession(await res.json());
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">
          Session not found, or you&apos;re not a member.
        </p>
        <Link href="/app" className="text-sm text-emerald-400 hover:underline">
          ← Your groups
        </Link>
      </main>
    );
  }
  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
        <p className="text-sm text-neutral-600">Loading…</p>
      </main>
    );
  }

  const cur = session.currency;
  const me = session.players.find((p) => p.is_me);
  const balanced = session.balance === 0 && session.total_cash_outs > 0;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-6 py-8">
      <Link
        href={`/app/groups/${session.group_id}`}
        className="text-sm text-neutral-500 hover:text-neutral-300"
      >
        ← Group
      </Link>

      <div>
        <h1 className="text-xl font-bold tracking-tight">
          {session.title || `Session · ${session.played_on}`}
        </h1>
        <p className="text-xs text-neutral-500">
          {session.played_on} · {session.status}
        </p>
      </div>

      <div
        className={`rounded-xl border px-4 py-3 text-center ${
          balanced
            ? "border-emerald-500/40 bg-emerald-500/10"
            : "border-amber-500/40 bg-amber-500/10"
        }`}
      >
        {balanced ? (
          <p className="font-semibold text-emerald-200">Balanced ✓</p>
        ) : (
          <p className="text-sm text-amber-200">
            Cash-outs are {formatMinor(Math.abs(session.balance), cur)}{" "}
            {session.balance > 0 ? "over" : "under"} buy-ins
          </p>
        )}
        <p className="mt-0.5 text-xs text-neutral-400">
          In {formatMinor(session.total_buy_ins, cur)} · Out{" "}
          {formatMinor(session.total_cash_outs, cur)}
        </p>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">Players</h2>
        {session.players.length === 0 ? (
          <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
            No one has bought in yet. Add your buy-in below to start.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {session.players.map((p) => (
              <li
                key={p.user_id}
                className={`rounded-lg border px-4 py-3 ${
                  p.is_me
                    ? "border-emerald-700/50 bg-emerald-500/5"
                    : "border-neutral-800 bg-neutral-900/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {p.display_name}
                    {p.is_me ? " (you)" : ""}
                  </span>
                  <span
                    className={`text-sm font-semibold ${
                      p.net === null
                        ? "text-neutral-500"
                        : p.net >= 0
                          ? "text-emerald-300"
                          : "text-red-300"
                    }`}
                  >
                    {p.net === null ? "—" : formatMinor(p.net, cur)}
                  </span>
                </div>
                <div className="mt-1 flex justify-between text-xs text-neutral-500">
                  <span>
                    In {formatMinor(p.buy_in_total, cur)} ({p.buy_ins.length})
                  </span>
                  <span>
                    Out {p.cash_out === null ? "—" : formatMinor(p.cash_out, cur)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {session.status === "open" && (
        <section className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
          <h2 className="text-sm font-semibold text-neutral-300">You</h2>

          <form onSubmit={addBuyIn} className="flex gap-2">
            <input
              inputMode="decimal"
              value={rebuy}
              onChange={(e) => setRebuy(e.target.value)}
              placeholder={me ? "Rebuy amount" : "Your buy-in"}
              className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {me ? "+ Rebuy" : "Buy in"}
            </button>
          </form>

          {me && me.buy_ins.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {me.buy_ins.map((b) => (
                <span
                  key={b.id}
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs"
                >
                  {formatMinor(b.amount, cur)}
                  <button
                    onClick={() => removeBuyIn(b.id)}
                    className="text-neutral-500 transition hover:text-red-400"
                    aria-label="Remove buy-in"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <form onSubmit={saveCashOut} className="flex gap-2">
            <input
              inputMode="decimal"
              value={cashout}
              onChange={(e) => setCashout(e.target.value)}
              placeholder={
                me?.cash_out != null
                  ? `Cash-out (now ${formatMinor(me.cash_out, cur)})`
                  : "Cash-out amount"
              }
              className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 transition hover:bg-neutral-900 disabled:opacity-50"
            >
              Set cash-out
            </button>
          </form>
        </section>
      )}

      <p className="text-center text-xs text-neutral-600">
        Closing the night + settlement (who pays whom) arrives in the next step.
      </p>
    </main>
  );
}
