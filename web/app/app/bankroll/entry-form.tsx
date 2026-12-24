"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { DANGER, PRIMARY, QUIET, SECONDARY } from "@/lib/button";
import { today } from "@/lib/dates";
import { Field, INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import { toInput, toMinor } from "@/lib/money";
import { MoneyInput } from "@/lib/money-input";
import { Net } from "@/lib/net";
import { Screen } from "@/lib/screen";
import { Segments } from "@/lib/segments";
import { Sheet } from "@/lib/sheet";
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

const BACK = { href: "/app/bankroll", label: "Back to your money" };

/** Add a game, or edit one: with an `entryId` it loads that entry first. */
export function EntryForm({ entryId }: { entryId?: string }) {
  const { data: entries, error, mutate } = useApi<Entry[]>(entryId ? "/me/entries" : null);
  const entry = entries?.find((e) => e.id === entryId);

  if (entryId && !entry) {
    return (
      <ScreenState
        error={error ?? (entries && new ApiError("No such entry", 404))}
        missing="This game doesn't exist, or it isn't yours."
        back={BACK}
        onRetry={() => mutate()}
      />
    );
  }
  // The key restarts the form if a newer version arrives after a cached one.
  return <EntryFields key={JSON.stringify(entry)} entry={entry} />;
}

/** "4.5" or "4,5" hours in minutes; null if it isn't a number. */
function toMinutes(hours: string): number | null {
  const hundredths = toMinor(hours);
  return hundredths === null ? null : Math.round((hundredths * 60) / 100);
}

const typed = (minor: number | null | undefined) => (minor == null ? "" : toInput(minor));

function EntryFields({ entry }: { entry?: Entry }) {
  const router = useRouter();
  const currency = useMyCurrency();
  const send = useApiSend();
  const { run, busy, error: saveError } = useAction();
  const [invalid, setInvalid] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [detailed, setDetailed] = useState(entry?.buy_in != null && entry.cash_out !== null);
  const [playedOn, setPlayedOn] = useState(entry?.played_on ?? "");
  const [location, setLocation] = useState(entry?.location ?? "");
  // Filled even for a detailed game, so switching to "Just the result" keeps it.
  const [won, setWon] = useState((entry?.net ?? 0) >= 0);
  const [amount, setAmount] = useState(entry ? typed(Math.abs(entry.net)) : "");
  const [buyIn, setBuyIn] = useState(typed(entry?.buy_in));
  const [cashOut, setCashOut] = useState(typed(entry?.cash_out));
  const [gameType, setGameType] = useState(entry?.game_type ?? "");
  const [stakes, setStakes] = useState(entry?.stakes ?? "");
  const [hours, setHours] = useState(
    entry?.duration_min ? toInput(Math.round((entry.duration_min * 100) / 60)) : "",
  );
  const [notes, setNotes] = useState(entry?.notes ?? "");

  useEffect(() => {
    // Only the browser knows the player's date, so not while rendering on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlayedOn((date) => date || today());
  }, []);

  const [paid, got] = [toMinor(buyIn), toMinor(cashOut)];

  /** What to send, or null after saying what is missing. */
  function result(): Partial<Entry> | null {
    if (!detailed) {
      const net = toMinor(amount);
      if (net === null) setInvalid("How much was it? For example 100, or 12.50.");
      return net === null ? null : { net: won ? net : -net };
    }
    const minutes = hours.trim() ? toMinutes(hours) : null;
    if (paid === null || got === null) {
      setInvalid("Fill in what you bought in for and what you left with.");
      return null;
    }
    if (hours.trim() && minutes === null) {
      setInvalid("How many hours was it? For example 4 or 4.5.");
      return null;
    }
    return {
      buy_in: paid,
      cash_out: got,
      ...(gameType.trim() && { game_type: gameType.trim() }),
      ...(stakes.trim() && { stakes: stakes.trim() }),
      ...(minutes !== null && { duration_min: minutes }),
      ...(notes.trim() && { notes: notes.trim() }),
    };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setInvalid("");
    const outcome = result();
    if (!outcome) return;
    const body = { played_on: playedOn, location: location.trim(), ...outcome };
    run(async () => {
      if (entry) await send("PATCH", `/me/entries/${entry.id}`, body);
      else await send("POST", "/me/entries", body);
      router.replace("/app/bankroll");
    });
  }

  return (
    <Screen title={entry ? "Change a game" : "Add a game"} back={BACK}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Where did you play?">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Casino, or a friend's place"
            maxLength={120}
            required
            pattern=".*\S.*"
            title="Where did you play?"
            dir="auto"
            className={INPUT}
          />
        </Field>
        <Field label="When?">
          <input
            type="date"
            value={playedOn}
            onChange={(e) => setPlayedOn(e.target.value)}
            required
            className={`${INPUT} min-h-12`}
          />
        </Field>

        <Segments
          label="How much to write down"
          options={[
            { key: "result", label: "Just the result" },
            { key: "details", label: "With details" },
          ]}
          value={detailed ? "details" : "result"}
          onChange={(key) => setDetailed(key === "details")}
        />

        {!detailed ? (
          <div className="flex flex-col gap-3">
            <Segments
              label="How did it go?"
              options={[
                { key: "won", label: "I won" },
                { key: "lost", label: "I lost" },
              ]}
              value={won ? "won" : "lost"}
              onChange={(key) => setWon(key === "won")}
            />
            <MoneyInput
              currency={currency}
              aria-label="How much?"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="text-3xl font-semibold"
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Bought in for">
                <MoneyInput
                  currency={currency}
                  value={buyIn}
                  onChange={(e) => setBuyIn(e.target.value)}
                  placeholder="0"
                />
              </Field>
              <Field label="Left with">
                <MoneyInput
                  currency={currency}
                  value={cashOut}
                  onChange={(e) => setCashOut(e.target.value)}
                  placeholder="0"
                />
              </Field>
            </div>
            {paid !== null && got !== null && (
              <p aria-live="polite" className="animate-fade -mt-2 text-[15px] text-muted">
                That&apos;s <Net amount={got - paid} currency={currency} />
              </p>
            )}
            <div className="grid grid-cols-3 gap-3">
              <Field label="Game">
                <input
                  value={gameType}
                  onChange={(e) => setGameType(e.target.value)}
                  placeholder="Hold'em"
                  maxLength={80}
                  className={INPUT}
                />
              </Field>
              <Field label="Blinds">
                <input
                  value={stakes}
                  onChange={(e) => setStakes(e.target.value)}
                  placeholder="1/2"
                  maxLength={40}
                  className={INPUT}
                />
              </Field>
              <Field label="Hours">
                <input
                  inputMode="decimal"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  placeholder="4.5"
                  className={INPUT}
                />
              </Field>
            </div>
            <Field label="Notes">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                maxLength={2000}
                dir="auto"
                className={INPUT}
              />
            </Field>
          </>
        )}

        {(invalid || saveError) && <ErrorNote>{invalid || saveError}</ErrorNote>}
        <button type="submit" disabled={busy} className={PRIMARY}>
          {busy ? "Saving…" : "Save"}
        </button>
        {entry && (
          <button type="button" onClick={() => setDeleting(true)} className={QUIET}>
            <Icon name="trash" size={18} /> Delete this game
          </button>
        )}
      </form>

      {entry && deleting && (
        <Sheet title="Delete this game?" onClose={() => setDeleting(false)}>
          <p className="mb-5 text-[15px] text-muted">
            It disappears from your results for good. You can&apos;t undo this.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setDeleting(false)} className={SECONDARY}>
              Keep it
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await send("DELETE", `/me/entries/${entry.id}`);
                  router.replace("/app/bankroll");
                })
              }
              className={DANGER}
            >
              Delete
            </button>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
