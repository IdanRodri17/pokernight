"use client";

import { useState } from "react";

import { PRIMARY } from "@/lib/button";
import { formatMinor, netClass, netLabel, toInput, toMinor } from "@/lib/money";
import { MoneyInput } from "@/lib/money-input";
import { ErrorNote } from "@/lib/states";
import { useAction } from "@/lib/use-api";

import type { Night, Player, Write } from "./night";

/** What a player's chips are worth at the end, with their result while they type. */
export function CashOutForm({
  night,
  player,
  write,
  onSaved,
  focus = false,
}: {
  night: Night;
  player: Player;
  write: Write;
  onSaved: () => void;
  focus?: boolean;
}) {
  const { run, busy, error } = useAction();
  const [chips, setChips] = useState(player.cash_out === null ? "" : toInput(player.cash_out));
  const amount = toMinor(chips);
  const net = amount === null ? null : amount - player.buy_in_total;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (amount === null) return;
    run(async () => {
      await write("PUT", `/sessions/${night.id}/cashout`, {
        amount,
        user_id: player.is_me ? undefined : player.user_id,
      });
      onSaved();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="block">
        <span className="mb-2 block font-medium">
          {player.is_me ? "What are your chips worth?" : "What are their chips worth?"}
        </span>
        <MoneyInput
          currency={night.currency}
          value={chips}
          onChange={(e) => setChips(e.target.value)}
          placeholder="0"
          data-focus={focus || undefined}
          className="text-3xl font-semibold"
        />
      </label>
      <p aria-live="polite" className="-mt-1 min-h-6 text-[15px] text-muted">
        {net !== null && (
          <>
            Bought in for {formatMinor(player.buy_in_total, night.currency)}, so that&apos;s{" "}
            <strong className={`font-semibold ${netClass(net)}`}>
              {net === 0 ? "even" : netLabel(net, night.currency)}
            </strong>
          </>
        )}
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" disabled={busy || amount === null} className={PRIMARY}>
        {amount === null ? "Cash out" : `Cash out ${formatMinor(amount, night.currency)}`}
      </button>
    </form>
  );
}
