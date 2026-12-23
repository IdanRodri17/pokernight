"use client";

import { Fragment, useState } from "react";
import { useSWRConfig } from "swr";

import { formatMinor, toMinor } from "@/lib/money";
import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

type Expense = {
  id: string;
  description: string;
  amount: number;
  paid_by_name: string;
  split_names: string[] | null; // null: everyone who plays
  can_remove: boolean;
};
type Member = { user_id: string; display_name: string };

const INPUT =
  "min-w-0 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600";

/** What the night cost besides poker. It joins the results in who pays whom. */
export function Expenses({
  sessionId,
  groupId,
  currency,
  myId,
  players,
  isOpen,
  isHost,
  refreshInterval,
}: {
  sessionId: string;
  groupId: string;
  currency: string;
  myId: string | null;
  players: number;
  isOpen: boolean;
  isHost: boolean;
  refreshInterval: number;
}) {
  const path = `/sessions/${sessionId}/expenses`;
  const { data: expenses, error: loadError } = useApi<Expense[]>(path, { refreshInterval });
  const { mutate } = useSWRConfig();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [adding, setAdding] = useState(false);
  const canAdd = isOpen || isHost;

  // On a closed night the payments change along with the expenses.
  const reload = () =>
    mutate((key) => Array.isArray(key) && String(key[0]).startsWith(`/sessions/${sessionId}/`));

  function remove(expense: Expense) {
    run(async () => {
      await send("DELETE", `/expenses/${expense.id}`);
      await reload();
    });
  }

  if (loadError) return <ErrorNote>{loadError.message}</ErrorNote>;
  if (!expenses || (expenses.length === 0 && !canAdd)) return null;

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm">
        <h2 className="font-semibold text-neutral-400">Shared expenses</h2>
        {expenses.length > 1 && (
          <span className="text-neutral-500 tabular-nums">{formatMinor(total, currency)}</span>
        )}
      </div>

      {expenses.length > 0 && (
        <ul className="flex flex-col gap-2">
          {expenses.map((e) => (
            <li
              key={e.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium" dir="auto">
                  {e.description}
                </p>
                <p className="mt-0.5 text-xs break-words text-neutral-500">
                  <Split expense={e} players={players} currency={currency} />
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                <span className="text-sm font-semibold tabular-nums">
                  {formatMinor(e.amount, currency)}
                </span>
                {e.can_remove && (
                  <button
                    type="button"
                    onClick={() => remove(e)}
                    disabled={busy}
                    className="-mb-1 py-1 text-xs text-red-400/80 transition hover:text-red-400 disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <ExpenseForm
          sessionId={sessionId}
          groupId={groupId}
          myId={myId}
          onSaved={reload}
          onClose={() => setAdding(false)}
        />
      ) : (
        canAdd && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="rounded-lg border border-dashed border-neutral-700 px-4 py-2.5 text-sm text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-300"
          >
            + Pizza, drinks, the room…
          </button>
        )
      )}

      {expenses.length > 0 && (
        <p className="text-xs text-neutral-600">
          {isOpen
            ? "Added to who pays whom at the end. Poker results stay the same."
            : "Already part of the payments above. Poker results stay the same."}
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  );
}

/** "Dana paid. Everyone's share is ₪30.00", or "₪40.00 each for Dana, Moshe". */
function Split({
  expense,
  players,
  currency,
}: {
  expense: Expense;
  players: number;
  currency: string;
}) {
  const names = expense.split_names;
  const people = names?.length ?? players;
  const each = formatMinor(Math.round(expense.amount / Math.max(people, 1)), currency);
  return (
    <>
      <bdi>{expense.paid_by_name}</bdi> paid.{" "}
      {!names ? (
        people === 0 ? (
          "Split between everyone who plays"
        ) : (
          `Everyone's share is ${each}`
        )
      ) : (
        <>
          {each} each for{" "}
          {names.map((name, i) => (
            <Fragment key={i}>
              {i > 0 && ", "}
              <bdi>{name}</bdi>
            </Fragment>
          ))}
        </>
      )}
    </>
  );
}

function ExpenseForm({
  sessionId,
  groupId,
  myId,
  onSaved,
  onClose,
}: {
  sessionId: string;
  groupId: string;
  myId: string | null;
  onSaved: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { data: group, error: loadError } = useApi<{ members: Member[] }>(`/groups/${groupId}`);
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [everyone, setEveryone] = useState(true);
  const [people, setPeople] = useState<string[]>([]);

  if (loadError) return <ErrorNote>{loadError.message}</ErrorNote>;
  if (!group) return <p className="text-sm text-neutral-600">Loading…</p>;

  const minor = toMinor(amount);
  const ready = description.trim() && minor && (everyone || people.length > 0);

  function save(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send("POST", `/sessions/${sessionId}/expenses`, {
        description: description.trim(),
        amount: minor,
        paid_by: paidBy || myId,
        split_between: everyone ? null : people,
      });
      await onSaved();
      onClose();
    });
  }

  const toggle = (id: string) =>
    setPeople(people.includes(id) ? people.filter((p) => p !== id) : [...people, id]);

  return (
    <form
      onSubmit={save}
      className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 p-4"
    >
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Pizza"
          aria-label="What was it for?"
          maxLength={80}
          dir="auto"
          autoFocus
          className={INPUT}
        />
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount"
          aria-label="Amount"
          className={INPUT}
        />
      </div>

      <label className="flex items-center gap-3 text-sm">
        <span className="w-20 shrink-0 text-neutral-500">Paid by</span>
        <select
          value={paidBy || (myId ?? "")}
          onChange={(e) => setPaidBy(e.target.value)}
          className={`${INPUT} flex-1`}
        >
          {group.members.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.user_id === myId ? "You" : m.display_name}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center gap-3 text-sm">
        <span className="w-20 shrink-0 text-neutral-500">Split</span>
        <div className="grid flex-1 grid-cols-2 gap-2">
          <Choice on={everyone} onClick={() => setEveryone(true)}>
            Everyone playing
          </Choice>
          <Choice on={!everyone} onClick={() => setEveryone(false)}>
            Some of us
          </Choice>
        </div>
      </div>
      {!everyone && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Who shares it?">
          {group.members.map((m) => (
            <Choice
              key={m.user_id}
              on={people.includes(m.user_id)}
              onClick={() => toggle(m.user_id)}
            >
              <bdi>{m.user_id === myId ? "You" : m.display_name}</bdi>
            </Choice>
          ))}
        </div>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="submit"
          disabled={busy || !ready}
          className="rounded-lg border border-emerald-600/50 px-4 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-50"
        >
          Add expense
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
        >
          Not now
        </button>
      </div>
    </form>
  );
}

function Choice({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`max-w-full truncate rounded-lg border px-3 py-2 text-sm transition ${
        on
          ? "border-neutral-500 bg-neutral-800 text-neutral-100"
          : "border-neutral-700 text-neutral-400 hover:border-neutral-600"
      }`}
    >
      {children}
    </button>
  );
}
