"use client";

import Link from "next/link";
import { useState } from "react";

import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

const CURRENCIES = [
  { code: "ILS", label: "₪ Israeli shekel" },
  { code: "USD", label: "$ US dollar" },
  { code: "EUR", label: "€ Euro" },
  { code: "GBP", label: "£ British pound" },
];

type Profile = { display_name: string; currency: string };

export function Settings() {
  const { data: profile, error, mutate } = useApi<Profile>("/auth/me");

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Home
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">⚙️ Settings</h1>

      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !profile ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : (
        <ProfileForm profile={profile} onSaved={() => mutate()} />
      )}
    </main>
  );
}

function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: () => void }) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [currency, setCurrency] = useState(profile.currency);
  const [saved, setSaved] = useState(false);

  function save(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    run(async () => {
      await send("PATCH", "/me", { display_name: displayName.trim() || undefined, currency });
      setSaved(true);
      onSaved();
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">Display name</span>
        <input
          value={displayName}
          onChange={(e) => {
            setDisplayName(e.target.value);
            setSaved(false);
          }}
          maxLength={80}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">Currency</span>
        <select
          value={currency}
          onChange={(e) => {
            setCurrency(e.target.value);
            setSaved(false);
          }}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <span className="text-xs text-neutral-600">
          Used for your personal hands and bankroll. Each group keeps its own currency.
        </span>
      </label>

      {error && <ErrorNote>{error}</ErrorNote>}

      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {busy ? "Saving…" : saved ? "Saved ✓" : "Save"}
      </button>
    </form>
  );
}
