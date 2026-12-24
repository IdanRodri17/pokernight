"use client";

import { useState } from "react";

import { QUIET, SMALL } from "@/lib/button";
import { Field, INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import type { Person } from "@/lib/people";
import { PeopleList } from "@/lib/people-list";
import { Sheet } from "@/lib/sheet";

/** Who was in the hand: somebody from the table, or just a name. */
export function WhoSheet({
  people,
  name: current,
  onPick,
  onRemove,
  onClose,
}: {
  people: Person[];
  name: string; // empty when nobody sits there yet
  onPick: (who: { user_id: string | null; name: string }) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(current);
  const name = draft.trim();

  return (
    <Sheet title="Who was it?" onClose={onClose}>
      {people.length > 0 && (
        <div className="mb-5">
          <PeopleList
            people={people}
            onPick={(p) => onPick({ user_id: p.user_id, name: p.display_name })}
          />
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name) onPick({ user_id: null, name });
        }}
      >
        <Field label={people.length > 0 ? "Somebody else" : "Their name"}>
          <span className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={80}
              dir="auto"
              data-focus={people.length === 0 || undefined}
              className={INPUT}
            />
            <button type="submit" disabled={!name} className={SMALL}>
              OK
            </button>
          </span>
        </Field>
      </form>
      {onRemove && (
        <button type="button" onClick={onRemove} className={`${QUIET} mt-4 w-full`}>
          <Icon name="trash" size={18} /> Take them out of this hand
        </button>
      )}
    </Sheet>
  );
}
