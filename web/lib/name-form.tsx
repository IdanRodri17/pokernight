"use client";

import { useState } from "react";

/** A title its owner can edit in place. Give it `key={value}`, so a rename made on
 *  another phone replaces what this one shows. */
export function NameForm({
  value,
  placeholder,
  maxLength,
  onSave,
}: {
  value: string;
  placeholder: string;
  maxLength: number;
  onSave: (name: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = draft.trim();
    if (name && name !== value) onSave(name);
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={maxLength}
        className="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-lg font-bold outline-none focus:border-neutral-600"
      />
      <button
        type="submit"
        className="rounded-lg border border-neutral-700 px-3 text-sm text-neutral-300 transition hover:bg-neutral-900"
      >
        Save
      </button>
    </form>
  );
}
