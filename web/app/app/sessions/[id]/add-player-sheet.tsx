"use client";

import { useState } from "react";

import { SMALL } from "@/lib/button";
import { INPUT } from "@/lib/field";
import type { Member, Person } from "@/lib/people";
import { PeopleList } from "@/lib/people-list";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

import type { Night } from "./night";

/** Who else sits down? The host picks one of the table's players, or adds a guest. */
export function AddPlayerSheet({
  night,
  refresh,
  onPick,
  onClose,
}: {
  night: Night;
  refresh: () => Promise<unknown>;
  onPick: (person: Person) => void;
  onClose: () => void;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [name, setName] = useState("");
  const playing = new Set(night.players.map((p) => p.user_id));
  const waiting = night.members.filter((m) => !playing.has(m.user_id));

  function addGuest(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    run(async () => {
      const guest = await send<Member>("POST", `/groups/${night.group_id}/members/guest`, {
        display_name: name.trim(),
      });
      await refresh(); // the guest is one of the table's players now
      onPick(guest);
    });
  }

  return (
    <Sheet title="Who sits down?" onClose={onClose}>
      {waiting.length > 0 && (
        <div className="mb-5">
          <PeopleList people={waiting} onPick={onPick} />
        </div>
      )}
      <form onSubmit={addGuest}>
        <label className="block">
          <span className="block font-medium">A new guest</span>
          <span className="mb-2 block text-[15px] text-muted">
            Somebody without the app. You enter their numbers.
          </span>
          <span className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Their name"
              maxLength={80}
              dir="auto"
              className={INPUT}
            />
            <button type="submit" disabled={busy || !name.trim()} className={SMALL}>
              Add
            </button>
          </span>
        </label>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </form>
    </Sheet>
  );
}
