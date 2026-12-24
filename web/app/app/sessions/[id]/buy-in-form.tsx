"use client";

import { useState } from "react";

import { formatMinor, toMinor } from "@/lib/money";
import { MoneyInput } from "@/lib/money-input";
import { ErrorNote } from "@/lib/states";
import { useAction } from "@/lib/use-api";

import { type Night, type Write, quickAmounts } from "./night";

/** The usual amounts, any other one, and the button that puts it on the table. */
export function BuyInForm({
  night,
  write,
  userId,
  verb,
  look,
}: {
  night: Night;
  write: Write;
  /** Whose buy-in, when the host reports it. Leave it out for your own. */
  userId?: string;
  verb: string; // on the button: "Buy in ₪100"
  look: string; // and its classes
}) {
  // Fixed until the next buy-in: the buttons may not move under somebody's thumb
  // because another phone added a new amount.
  const [{ amounts, usual }, setOffer] = useState(() => quickAmounts(night));
  const [picked, setPicked] = useState<number | "other" | null>(null);
  const [typed, setTyped] = useState("");
  const { run, busy, error } = useAction();

  const choice = picked ?? usual;
  const amount = choice === "other" ? toMinor(typed) || null : choice;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount) return;
    run(async () => {
      const after = await write("POST", `/sessions/${night.id}/buyins`, {
        amount,
        user_id: userId,
      });
      setOffer(quickAmounts(after));
      setPicked(null);
      setTyped("");
    });
  }

  const option = (key: number | "other", label: string) => (
    <button
      key={key}
      type="button"
      aria-pressed={choice === key}
      onClick={() => setPicked(key)}
      className={`min-h-13 flex-1 rounded-2xl font-semibold transition ${
        choice === key
          ? "bg-white/10 ring-2 ring-ivory ring-inset"
          : "bg-white/6 text-ivory/90 hover:bg-white/10"
      }`}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div role="group" aria-label="Amount" className="flex gap-2">
        {amounts.map((a) => option(a, formatMinor(a, night.currency)))}
        {option("other", "Other")}
      </div>
      {choice === "other" && (
        <MoneyInput
          currency={night.currency}
          aria-label="Other amount"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoFocus
        />
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" disabled={busy || !amount} className={look}>
        {amount ? `${verb} ${formatMinor(amount, night.currency)}` : verb}
      </button>
    </form>
  );
}
