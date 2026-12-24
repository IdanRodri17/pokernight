"use client";

import { useState } from "react";

import { SMALL } from "@/lib/button";
import { Field, INPUT } from "@/lib/field";

/** A name its owner can change. Give it `key={value}`, so a rename made on another
 *  phone replaces what this one shows. */
export function NameForm({
  label,
  value,
  placeholder,
  maxLength,
  onSave,
}: {
  label: string;
  value: string;
  placeholder?: string;
  maxLength: number;
  onSave: (name: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const name = draft.trim();
  const changed = name !== "" && name !== value;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (changed) onSave(name);
  }

  return (
    <form onSubmit={submit}>
      <Field label={label}>
        <span className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            dir="auto"
            className={INPUT}
          />
          <button type="submit" disabled={!changed} className={SMALL}>
            Save
          </button>
        </span>
      </Field>
    </form>
  );
}
