"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { formatMinor, toMinor, toSignedMinor } from "@/lib/money";

// Personal entries aren't tied to a group, so there's no per-entry currency yet.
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

const inputClass =
  "w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-neutral-500">{label}</span>
      {children}
    </label>
  );
}

export function EntryForm({ entryId }: { entryId?: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const router = useRouter();
  const editing = Boolean(entryId);

  const [detailed, setDetailed] = useState(false);
  const [playedOn, setPlayedOn] = useState("");
  const [location, setLocation] = useState("");
  const [net, setNet] = useState("");
  const [buyIn, setBuyIn] = useState("");
  const [cashOut, setCashOut] = useState("");
  const [gameType, setGameType] = useState("");
  const [stakes, setStakes] = useState("");
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!entryId);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    if (!entryId) {
      setPlayedOn((p) => p || new Date().toISOString().slice(0, 10));
      return;
    }
    const res = await apiFetch("/me/entries", token);
    if (!res.ok) {
      setLoadFailed(true);
      setLoaded(true);
      return;
    }
    const rows: Entry[] = await res.json();
    const e = rows.find((r) => r.id === entryId);
    if (!e) {
      setLoadFailed(true);
      setLoaded(true);
      return;
    }
    setPlayedOn(e.played_on);
    setLocation(e.location);
    setGameType(e.game_type ?? "");
    setStakes(e.stakes ?? "");
    setDuration(e.duration_min === null ? "" : String(e.duration_min));
    setNotes(e.notes ?? "");
    // always seed net so toggling Detailed -> Quick keeps the derived value
    setNet(String(e.net / 100));
    if (e.buy_in !== null && e.cash_out !== null) {
      setDetailed(true);
      setBuyIn(String(e.buy_in / 100));
      setCashOut(String(e.cash_out / 100));
    }
    setLoaded(true);
  }, [token, entryId]);

  useEffect(() => {
    load();
  }, [load]);

  const buyInMinor = toMinor(buyIn);
  const cashOutMinor = toMinor(cashOut);
  const netPreview =
    detailed && buyInMinor !== null && cashOutMinor !== null
      ? cashOutMinor - buyInMinor
      : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!playedOn) {
      setError("Pick a date.");
      return;
    }
    if (!location.trim()) {
      setError("Where did you play?");
      return;
    }

    const payload: Record<string, unknown> = {
      played_on: playedOn,
      location: location.trim(),
    };
    if (detailed) {
      if (buyInMinor === null || cashOutMinor === null) {
        setError("Enter a valid buy-in and cash-out.");
        return;
      }
      payload.buy_in = buyInMinor;
      payload.cash_out = cashOutMinor;
      if (gameType.trim()) payload.game_type = gameType.trim();
      if (stakes.trim()) payload.stakes = stakes.trim();
      if (duration.trim()) {
        const d = Number(duration);
        if (!Number.isInteger(d) || d < 0) {
          setError("Duration must be a whole number of minutes.");
          return;
        }
        payload.duration_min = d;
      }
      if (notes.trim()) payload.notes = notes.trim();
    } else {
      const n = toSignedMinor(net);
      if (n === null) {
        setError("Enter a net amount, e.g. 100 or -50.");
        return;
      }
      payload.net = n;
    }

    setBusy(true);
    const res = await apiFetch(editing ? `/me/entries/${entryId}` : "/me/entries", token, {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    });
    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(apiError(body, "Couldn't save the entry"));
      return;
    }
    router.push("/app/bankroll");
  }

  async function remove() {
    setBusy(true);
    const res = await apiFetch(`/me/entries/${entryId}`, token, { method: "DELETE" });
    setBusy(false);
    if (res.ok) router.push("/app/bankroll");
    else setError("Couldn't delete the entry.");
  }

  if (loadFailed) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">That entry doesn&apos;t exist or isn&apos;t yours.</p>
        <Link href="/app/bankroll" className="text-sm text-emerald-400 hover:underline">
          ← Back to My Bankroll
        </Link>
      </main>
    );
  }

  if (!loaded) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
        <p className="text-sm text-neutral-600">Loading…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app/bankroll" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← My Bankroll
      </Link>

      <h1 className="text-2xl font-bold tracking-tight">
        {editing ? "Edit entry" : "Add a game"}
      </h1>

      {/* Quick / Detailed toggle */}
      <div className="flex gap-1">
        {[
          { key: false, label: "Quick" },
          { key: true, label: "Detailed" },
        ].map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => setDetailed(m.key)}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              detailed === m.key
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Date">
          <input
            type="date"
            value={playedOn}
            onChange={(e) => setPlayedOn(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field label="Where">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Moshe's house"
            maxLength={120}
            className={inputClass}
          />
        </Field>

        {detailed ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Buy-in">
                <input
                  inputMode="decimal"
                  value={buyIn}
                  onChange={(e) => setBuyIn(e.target.value)}
                  placeholder="0.00"
                  className={inputClass}
                />
              </Field>
              <Field label="Cash-out">
                <input
                  inputMode="decimal"
                  value={cashOut}
                  onChange={(e) => setCashOut(e.target.value)}
                  placeholder="0.00"
                  className={inputClass}
                />
              </Field>
            </div>
            <p className="text-xs text-neutral-500">
              Net:{" "}
              <span
                className={
                  netPreview === null
                    ? "text-neutral-500"
                    : netPreview > 0
                      ? "font-semibold text-emerald-300"
                      : netPreview < 0
                        ? "font-semibold text-red-300"
                        : "text-neutral-400"
                }
              >
                {netPreview === null ? "—" : formatMinor(netPreview, CUR)}
              </span>
            </p>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Game type (optional)">
                <input
                  value={gameType}
                  onChange={(e) => setGameType(e.target.value)}
                  placeholder="NLH cash"
                  maxLength={80}
                  className={inputClass}
                />
              </Field>
              <Field label="Stakes (optional)">
                <input
                  value={stakes}
                  onChange={(e) => setStakes(e.target.value)}
                  placeholder="1/2"
                  maxLength={40}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Duration in minutes (optional)">
              <input
                inputMode="numeric"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="240"
                className={inputClass}
              />
            </Field>
            <Field label="Notes (optional)">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={2000}
                className={inputClass}
              />
            </Field>
          </>
        ) : (
          <Field label="Net result">
            <input
              inputMode="text"
              value={net}
              onChange={(e) => setNet(e.target.value)}
              placeholder="+100 or -50"
              className={inputClass}
            />
          </Field>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Saving…" : editing ? "Save changes" : "Add entry"}
          </button>
          <Link
            href="/app/bankroll"
            className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
          >
            Cancel
          </Link>
        </div>

        {editing && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="self-center text-sm text-red-400/80 transition hover:text-red-400 disabled:opacity-50"
          >
            Delete this entry
          </button>
        )}
      </form>
    </main>
  );
}
