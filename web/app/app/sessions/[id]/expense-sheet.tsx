"use client";

import { useState } from "react";

import { PRIMARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { Field, INPUT } from "@/lib/field";
import { formatMinor, toMinor } from "@/lib/money";
import { MoneyInput } from "@/lib/money-input";
import { Segments } from "@/lib/segments";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import type { Night } from "./night";

const WHO = [
  { key: "everyone", label: "All players" },
  { key: "some", label: "Some of us" },
] as const;

/** Somebody paid for something. Who, how much, and who shares it? */
export function ExpenseSheet({
  night,
  onSaved,
  onClose,
}: {
  night: Night;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const myId = useUserId();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [description, setDescription] = useState("");
  const [typed, setTyped] = useState("");
  const [payer, setPayer] = useState<string | null>(null); // null: me
  const [who, setWho] = useState<(typeof WHO)[number]["key"]>("everyone");
  const [people, setPeople] = useState<string[]>([]);

  const everyone = who === "everyone";
  const amount = toMinor(typed) || null;
  const sharing = everyone ? night.players.length : people.length;
  const ready = Boolean(description.trim() && amount && (everyone || people.length > 0));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    run(async () => {
      await send("POST", `/sessions/${night.id}/expenses`, {
        description: description.trim(),
        amount,
        paid_by: payer ?? myId,
        split_between: everyone ? null : people,
      });
      await onSaved();
    });
  }

  const toggle = (id: string) =>
    setPeople(people.includes(id) ? people.filter((p) => p !== id) : [...people, id]);

  return (
    <Sheet title="Split a cost" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <Field label="What was it?">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Pizza"
              maxLength={80}
              dir="auto"
              data-focus
              className={INPUT}
            />
          </Field>
          <Field label="How much?">
            <MoneyInput
              currency={night.currency}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
        <Field label="Who paid?">
          <select
            value={payer ?? myId ?? ""}
            onChange={(e) => setPayer(e.target.value)}
            className={INPUT}
          >
            {night.members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.user_id === myId ? "You" : m.display_name}
              </option>
            ))}
          </select>
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">Who shares it?</p>
          <Segments label="Who shares it?" options={[...WHO]} value={who} onChange={setWho} />
          {!everyone && (
            <div role="group" aria-label="They share it" className="mt-3 flex flex-wrap gap-2">
              {night.members.map((m) => {
                const on = people.includes(m.user_id);
                return (
                  <button
                    key={m.user_id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(m.user_id)}
                    className={`flex min-h-11 max-w-full items-center gap-2 rounded-full pr-4 pl-1.5 text-[15px] font-medium transition ${
                      on
                        ? "bg-white/10 ring-2 ring-ivory ring-inset"
                        : "bg-white/6 text-ivory/90 hover:bg-white/10"
                    }`}
                  >
                    <Chip id={m.user_id} name={m.display_name} size={30} />
                    <bdi className="truncate">{m.user_id === myId ? "You" : m.display_name}</bdi>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy || !ready} className={PRIMARY}>
          {amount ? `Split ${formatMinor(amount, night.currency)}` : "Split it"}
          {amount && sharing > 1 && (
            <span className="font-medium opacity-70">
              {formatMinor(Math.round(amount / sharing), night.currency)} each
            </span>
          )}
        </button>
      </form>
    </Sheet>
  );
}
