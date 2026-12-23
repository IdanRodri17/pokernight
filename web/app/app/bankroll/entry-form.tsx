"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { today } from "@/lib/dates";
import { formatMinor, toMinor, toSignedMinor } from "@/lib/money";
import { ErrorNote, ScreenState } from "@/lib/states";
import { ApiError, useAction, useApi, useApiSend } from "@/lib/use-api";
import { useMyCurrency } from "@/lib/use-my-currency";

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

/** Add a game, or edit one: with an `entryId` it loads that entry first. */
export function EntryForm({ entryId }: { entryId?: string }) {
  const { data: entries, error, mutate } = useApi<Entry[]>(entryId ? "/me/entries" : null);
  const entry = entries?.find((e) => e.id === entryId);

  if (entryId && !entry) {
    return (
      <ScreenState
        error={error ?? (entries && new ApiError("No such entry", 404))}
        missing="That entry doesn't exist or isn't yours."
        back={{ href: "/app/bankroll", label: "Back to My Bankroll" }}
        onRetry={() => mutate()}
      />
    );
  }
  // The key restarts the form if a newer version arrives after a cached one.
  return <EntryFields key={JSON.stringify(entry)} entry={entry} />;
}

const major = (minor: number | null | undefined) => (minor == null ? "" : String(minor / 100));

function EntryFields({ entry }: { entry?: Entry }) {
  const router = useRouter();
  const cur = useMyCurrency();
  const send = useApiSend();
  const { run, busy, error: saveError } = useAction();
  const editing = entry !== undefined;

  const [detailed, setDetailed] = useState(entry?.buy_in != null && entry.cash_out !== null);
  const [playedOn, setPlayedOn] = useState(entry?.played_on ?? "");
  const [location, setLocation] = useState(entry?.location ?? "");
  // Filled even for a detailed entry, so switching to Quick keeps the result.
  const [net, setNet] = useState(major(entry?.net));
  const [buyIn, setBuyIn] = useState(major(entry?.buy_in));
  const [cashOut, setCashOut] = useState(major(entry?.cash_out));
  const [gameType, setGameType] = useState(entry?.game_type ?? "");
  const [stakes, setStakes] = useState(entry?.stakes ?? "");
  const [duration, setDuration] = useState(entry?.duration_min?.toString() ?? "");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    // Only the browser knows the player's date, so not while rendering on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlayedOn((date) => date || today());
  }, []);

  const buyInMinor = toMinor(buyIn);
  const cashOutMinor = toMinor(cashOut);
  const netPreview =
    detailed && buyInMinor !== null && cashOutMinor !== null
      ? cashOutMinor - buyInMinor
      : null;

  function submit(e: React.FormEvent) {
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

    run(async () => {
      if (entry) await send("PATCH", `/me/entries/${entry.id}`, payload);
      else await send("POST", "/me/entries", payload);
      router.push("/app/bankroll");
    });
  }

  function remove(entryId: string) {
    run(async () => {
      await send("DELETE", `/me/entries/${entryId}`);
      router.push("/app/bankroll");
    });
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
                {netPreview === null ? "—" : formatMinor(netPreview, cur)}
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

        {(error || saveError) && <ErrorNote>{error || saveError}</ErrorNote>}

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

        {entry && (
          <button
            type="button"
            onClick={() => remove(entry.id)}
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
