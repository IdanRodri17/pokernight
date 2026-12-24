"use client";

import { useState } from "react";
import { useSWRConfig } from "swr";

import { DANGER } from "@/lib/button";
import { Chip, EmptySeat } from "@/lib/chip";
import { formatMinor } from "@/lib/money";
import { Name } from "@/lib/name";
import type { Person } from "@/lib/people";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { ExpenseSheet } from "./expense-sheet";
import { LIVE_REFRESH_MS, type Night } from "./night";

export type Expense = {
  id: string;
  description: string;
  amount: number;
  paid_by: Person;
  split_between: Person[] | null; // null: everyone who plays
  can_remove: boolean;
};

const ROW =
  "flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition hover:bg-panel";

/** Pizza, drinks, the room: what the night cost besides poker. It joins the results in
 *  who pays whom. */
export function Expenses({ night }: { night: Night }) {
  const open = night.status === "open";
  const { data: expenses, error: loadError } = useApi<Expense[]>(
    `/sessions/${night.id}/expenses`,
    { refreshInterval: open ? LIVE_REFRESH_MS : 0 },
  );
  const { mutate } = useSWRConfig();
  const [sheet, setSheet] = useState<Expense | "new" | null>(null);
  const canAdd = open || night.is_host;
  const dismiss = () => setSheet(null);

  async function saved() {
    // On a closed night the payments change along with the costs.
    await mutate((key) => Array.isArray(key) && String(key[0]).startsWith(`/sessions/${night.id}/`));
    dismiss();
  }

  if (loadError) return <ErrorNote>{loadError.message}</ErrorNote>;
  if (!expenses || (expenses.length === 0 && !canAdd)) return null;

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <section>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Shared costs</h2>
        {expenses.length > 1 && (
          <span className="text-sm text-muted tabular-nums">
            {formatMinor(total, night.currency)}
          </span>
        )}
      </div>
      <ul className="-mx-2">
        {expenses.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setSheet(e)} className={ROW}>
              <Chip id={e.paid_by.user_id} name={e.paid_by.display_name} />
              <span className="min-w-0 flex-1">
                <Name className="font-medium">{e.description}</Name>
                <span className="block text-sm break-words text-muted">
                  <Shares expense={e} night={night} />
                </span>
              </span>
              <span className="font-semibold tabular-nums">
                {formatMinor(e.amount, night.currency)}
              </span>
            </button>
          </li>
        ))}
        {canAdd && (
          <li>
            <button type="button" onClick={() => setSheet("new")} className={ROW}>
              <EmptySeat />
              <span className="font-medium">Pizza, drinks, the room</span>
            </button>
          </li>
        )}
      </ul>
      {expenses.length > 0 && (
        <p className="mt-1 text-sm text-faint">
          {open ? "Counted in who pays whom at the end." : "Already counted in who pays whom."} The
          poker results stay the same.
        </p>
      )}

      {sheet === "new" ? (
        <ExpenseSheet night={night} onSaved={saved} onClose={dismiss} />
      ) : (
        sheet && <OneExpense expense={sheet} night={night} onRemoved={saved} onClose={dismiss} />
      )}
    </section>
  );
}

/** "Dana paid, ₪45 each", or "You paid, ₪10 each for Dana and Omer". */
function Shares({ expense, night }: { expense: Expense; night: Night }) {
  const myId = useUserId();
  const { paid_by: payer, split_between: some } = expense;
  const count = some?.length ?? night.players.length;
  return (
    <>
      <bdi>{payer.user_id === myId ? "You" : payer.display_name}</bdi> paid
      {count > 1 && `, ${formatMinor(Math.round(expense.amount / count), night.currency)} each`}
      {some?.map((person, i) => (
        <span key={person.user_id}>
          {i === 0 ? " for " : i === count - 1 ? " and " : ", "}
          <bdi>{person.user_id === myId ? "you" : person.display_name}</bdi>
        </span>
      ))}
    </>
  );
}

function OneExpense({
  expense,
  night,
  onRemoved,
  onClose,
}: {
  expense: Expense;
  night: Night;
  onRemoved: () => Promise<void>;
  onClose: () => void;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  return (
    <Sheet title={<bdi className="break-words">{expense.description}</bdi>} onClose={onClose}>
      <p className="text-[44px] leading-none font-bold tracking-tight">
        {formatMinor(expense.amount, night.currency)}
      </p>
      <p className="mt-2 mb-5 text-[15px] break-words text-muted">
        <Shares expense={expense} night={night} />
      </p>
      {error && (
        <div className="mb-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {expense.can_remove && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await send("DELETE", `/expenses/${expense.id}`);
              await onRemoved();
            })
          }
          className={`${DANGER} w-full`}
        >
          Remove
        </button>
      )}
    </Sheet>
  );
}
