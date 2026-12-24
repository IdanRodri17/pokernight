"use client";

import { useState } from "react";

import { PRIMARY } from "@/lib/button";
import { localInput } from "@/lib/dates";
import { Field, INPUT } from "@/lib/field";
import type { GameNight } from "@/lib/game-nights";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

/** Most tables play on a fixed day, so suggest a week after tonight. "Tonight" lasts
 *  until six in the morning: the next game gets planned while this one winds down. */
function suggestedStart(): Date {
  const at = new Date();
  at.setHours(at.getHours() - 6);
  at.setDate(at.getDate() + 7);
  at.setHours(20, 0, 0, 0);
  return at;
}

/** Plan a game, or change the given one. */
export function PlanSheet({
  groupId,
  game,
  refresh,
  onClose,
}: {
  groupId: string;
  game?: GameNight;
  refresh: () => Promise<unknown>;
  onClose: () => void;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [startsAt, setStartsAt] = useState(() =>
    localInput(game ? new Date(game.starts_at) : suggestedStart()),
  );
  const [location, setLocation] = useState(game?.location ?? "");
  const [notes, setNotes] = useState(game?.notes ?? "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send(
        game ? "PUT" : "POST",
        game ? `/game-nights/${game.id}` : `/groups/${groupId}/game-nights`,
        {
          starts_at: new Date(startsAt).toISOString(),
          location: location.trim() || null,
          notes: notes.trim() || null,
        },
      );
      await refresh();
      onClose();
    });
  }

  return (
    <Sheet title={game ? "Change the game" : "Plan the next game"} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <Field label="When">
          <input
            type="datetime-local"
            required
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Where">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Dana's place"
            maxLength={120}
            dir="auto"
            className={INPUT}
          />
        </Field>
        <Field label="Anything to know?">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Buy-in, chips, who brings the snacks"
            rows={2}
            maxLength={500}
            dir="auto"
            className={INPUT}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy} className={PRIMARY}>
          {game ? "Save" : "Plan it"}
        </button>
      </form>
    </Sheet>
  );
}
