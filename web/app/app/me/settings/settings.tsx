"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";

const CURRENCIES = [
  { code: "ILS", label: "₪ Israeli shekel" },
  { code: "USD", label: "$ US dollar" },
  { code: "EUR", label: "€ Euro" },
  { code: "GBP", label: "£ British pound" },
];

export function Settings() {
  const { data } = useSession();
  const token = data?.accessToken;
  const [displayName, setDisplayName] = useState("");
  const [currency, setCurrency] = useState("ILS");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch("/auth/me", token);
    if (res.ok) {
      const u = await res.json();
      setDisplayName(u.display_name ?? "");
      setCurrency(u.currency ?? "ILS");
      setLoaded(true);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError("");
    setSaved(false);
    const res = await apiFetch("/me", token, {
      method: "PATCH",
      body: JSON.stringify({ display_name: displayName.trim() || undefined, currency }),
    });
    const body = await res.json().catch(() => null);
    setSaving(false);
    if (res.ok) setSaved(true);
    else setError(apiError(body, "Couldn't save your settings"));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Home
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">⚙️ Settings</h1>

      {!loaded ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : (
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

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {saving ? "Saving…" : saved ? "Saved ✓" : "Save"}
          </button>
        </form>
      )}
    </main>
  );
}
