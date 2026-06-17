"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { formatMinor, toMinor } from "@/lib/money";

import { Settlements } from "./settlements";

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
  is_host: boolean;
  can_rename: boolean;
  players: Player[];
  total_buy_ins: number;
  total_cash_outs: number;
  balance: number;
};
type RosterMember = {
  user_id: string;
  display_name: string;
  is_guest: boolean;
  role: string;
};
type CloseBlock = {
  reason: string;
  total_buy_ins: number;
  total_cash_outs: number;
  difference: number;
  unreported: string[];
  breakdown: {
    display_name: string;
    buy_in_total: number;
    cash_out: number | null;
    net: number | null;
  }[];
};

export function SessionScreen({ sessionId }: { sessionId: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const myId = data?.user?.id;
  const [session, setSession] = useState<SessionData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [rebuy, setRebuy] = useState("");
  const [cashout, setCashout] = useState("");
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeBlock, setCloseBlock] = useState<CloseBlock | null>(null);
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [selectedId, setSelectedId] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/sessions/${sessionId}`, token);
    if (res.ok) {
      const d: SessionData = await res.json();
      setSession(d);
      setTitleInput(d.title ?? "");
    } else if (res.status === 404) {
      setNotFound(true);
    }
  }, [token, sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  // Host needs the roster (incl. guests) to report on their behalf.
  useEffect(() => {
    if (!token || !session?.is_host) return;
    apiFetch(`/groups/${session.group_id}`, token).then(async (res) => {
      if (res.ok) {
        const g = await res.json();
        setRoster(g.members ?? []);
      }
    });
  }, [token, session?.is_host, session?.group_id]);

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    const t = titleInput.trim();
    if (!t || t === (session?.title ?? "")) return;
    const res = await apiFetch(`/sessions/${sessionId}`, token, {
      method: "PATCH",
      body: JSON.stringify({ title: t }),
    });
    if (res.ok) setSession(await res.json());
  }

  async function addBuyIn(e: React.FormEvent) {
    e.preventDefault();
    const minor = toMinor(rebuy);
    if (minor === null || minor <= 0) return;
    const forSelf = !selectedId || selectedId === myId;
    setBusy(true);
    const res = await apiFetch(`/sessions/${sessionId}/buyins`, token, {
      method: "POST",
      body: JSON.stringify({
        amount: minor,
        ...(forSelf ? {} : { user_id: selectedId }),
      }),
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
    const forSelf = !selectedId || selectedId === myId;
    setBusy(true);
    const res = await apiFetch(`/sessions/${sessionId}/cashout`, token, {
      method: "PUT",
      body: JSON.stringify({
        amount: minor,
        ...(forSelf ? {} : { user_id: selectedId }),
      }),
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

  async function confirmMine() {
    setBusy(true);
    const res = await apiFetch(`/sessions/${sessionId}/confirm`, token, { method: "POST" });
    setBusy(false);
    if (res.ok) setSession(await res.json());
  }

  async function closeNight(override: boolean) {
    setClosing(true);
    const res = await apiFetch(
      `/sessions/${sessionId}/close${override ? "?override=true" : ""}`,
      token,
      { method: "POST" },
    );
    setClosing(false);
    if (res.ok) {
      setSession(await res.json());
      setCloseBlock(null);
    } else if (res.status === 409) {
      const body = await res.json().catch(() => null);
      if (body?.detail && typeof body.detail === "object") setCloseBlock(body.detail);
    }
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
  const isOpen = session.status === "open";
  const balanced = session.balance === 0 && session.total_cash_outs > 0;
  const reportFor = selectedId || myId || "";
  const reportTarget = session.players.find((p) => p.user_id === reportFor);
  const reportSelf = reportFor === myId;
  const guests = roster.filter((m) => m.is_guest);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-6 py-8">
      <Link
        href={`/app/groups/${session.group_id}`}
        className="text-sm text-neutral-500 hover:text-neutral-300"
      >
        ← Group
      </Link>

      {session.can_rename ? (
        <form onSubmit={rename} className="flex gap-2">
          <input
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Session name"
            maxLength={120}
            className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-lg font-bold outline-none focus:border-neutral-600"
          />
          <button
            type="submit"
            className="rounded-lg border border-neutral-700 px-3 text-sm text-neutral-300 transition hover:bg-neutral-900"
          >
            Save
          </button>
        </form>
      ) : (
        <h1 className="text-xl font-bold tracking-tight">
          {session.title || `Session · ${session.played_on}`}
        </h1>
      )}
      <p className="-mt-3 text-xs text-neutral-500">
        {session.played_on} · {session.status}
      </p>

      <Link
        href={`/app/sessions/${session.id}/log-hand`}
        className="rounded-lg border border-neutral-700 px-4 py-2.5 text-center text-sm font-medium text-neutral-200 transition hover:bg-neutral-900"
      >
        📸 Log the hand
      </Link>

      <div
        className={`rounded-xl border px-4 py-3 text-center ${
          !isOpen
            ? "border-neutral-700 bg-neutral-900/60"
            : balanced
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-amber-500/40 bg-amber-500/10"
        }`}
      >
        {!isOpen ? (
          <p className="font-semibold text-neutral-300">Closed</p>
        ) : balanced ? (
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
                    {p.confirmed ? (
                      <span className="ml-1 text-emerald-400" title="Confirmed">
                        ✓
                      </span>
                    ) : null}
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

      {!isOpen && (
        <>
          {session.players.some((p) => p.cash_out === null) && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Some players were never cashed out, so this settle-up is incomplete.
              For a clean result, run a session where everyone has a cash-out and
              the totals balance.
            </div>
          )}
          <Settlements
            sessionId={sessionId}
            currency={cur}
            isHost={session.is_host}
          />
        </>
      )}

      {isOpen && (
        <section className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
          {session.is_host && guests.length > 0 ? (
            <div className="flex items-center gap-2">
              <h2 className="shrink-0 text-sm font-semibold text-neutral-300">
                Report for
              </h2>
              <select
                value={reportFor}
                onChange={(e) => setSelectedId(e.target.value)}
                className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-2 py-1.5 text-sm outline-none focus:border-neutral-600"
              >
                <option value={myId}>You</option>
                {guests.map((g) => (
                  <option key={g.user_id} value={g.user_id}>
                    {g.display_name} (guest)
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <h2 className="text-sm font-semibold text-neutral-300">You</h2>
          )}

          <form onSubmit={addBuyIn} className="flex gap-2">
            <input
              inputMode="decimal"
              value={rebuy}
              onChange={(e) => setRebuy(e.target.value)}
              placeholder={reportTarget ? "Rebuy amount" : "Buy-in amount"}
              className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {reportTarget ? "+ Rebuy" : "Buy in"}
            </button>
          </form>

          {reportTarget && reportTarget.buy_ins.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {reportTarget.buy_ins.map((b) => (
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
                reportTarget?.cash_out != null
                  ? `Cash-out (now ${formatMinor(reportTarget.cash_out, cur)})`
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

          {reportSelf &&
            me &&
            (me.confirmed ? (
              <p className="text-sm text-emerald-300">✓ You&apos;ve confirmed your numbers</p>
            ) : (
              <button
                onClick={confirmMine}
                disabled={busy}
                className="rounded-lg border border-emerald-600/50 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-50"
              >
                Confirm my numbers
              </button>
            ))}
        </section>
      )}

      {session.is_host && isOpen && (
        <section>
          {closeBlock ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-left">
              <p className="font-semibold text-amber-200">Can&apos;t close yet</p>
              {closeBlock.unreported.length > 0 ? (
                <p className="mt-1 text-sm text-amber-200/90">
                  No cash-out yet from: {closeBlock.unreported.join(", ")}.
                </p>
              ) : (
                <p className="mt-1 text-sm text-amber-200/90">
                  Cash-outs are {formatMinor(Math.abs(closeBlock.difference), cur)}{" "}
                  {closeBlock.difference > 0 ? "over" : "short of"} buy-ins — recount,
                  or close anyway.
                </p>
              )}
              <div className="mt-3 flex flex-col gap-1 text-xs text-neutral-300">
                {closeBlock.breakdown.map((r, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{r.display_name}</span>
                    <span>
                      in {formatMinor(r.buy_in_total, cur)} · out{" "}
                      {r.cash_out === null ? "—" : formatMinor(r.cash_out, cur)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => closeNight(true)}
                  disabled={closing}
                  className="flex-1 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:opacity-50"
                >
                  Close anyway
                </button>
                <button
                  onClick={() => setCloseBlock(null)}
                  className="flex-1 rounded-lg border border-neutral-700 px-4 py-2 text-sm text-neutral-300 transition hover:bg-neutral-900"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => closeNight(false)}
              disabled={closing}
              className="w-full rounded-lg border border-neutral-700 px-4 py-3 text-sm font-semibold text-neutral-200 transition hover:bg-neutral-900 disabled:opacity-50"
            >
              {closing ? "Closing…" : "Close night"}
            </button>
          )}
        </section>
      )}

      <p className="text-center text-xs text-neutral-600">
        {isOpen
          ? "Closing the night runs the balance check, then computes who pays whom."
          : "Results will roll into the leaderboard (next step)."}
      </p>
    </main>
  );
}
