"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";

type Group = {
  id: string;
  name: string;
  invite_code: string;
  currency: string;
  role: string | null;
};

export function Groups() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch("/groups", token);
    if (res.ok) setGroups(await res.json());
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    const res = await apiFetch("/groups", token, {
      method: "POST",
      body: JSON.stringify({ name: name.trim() }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Couldn't create the group.");
      return;
    }
    setName("");
    load();
  }

  async function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setError(null);
    const res = await apiFetch("/groups/join", token, {
      method: "POST",
      body: JSON.stringify({ invite_code: code.trim() }),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 404 ? "No group with that code." : "Couldn't join.");
      return;
    }
    setCode("");
    load();
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">Your groups</h2>
        {groups === null ? (
          <p className="text-sm text-neutral-600">Loading…</p>
        ) : groups.length === 0 ? (
          <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-6 text-center text-sm text-neutral-500">
            No groups yet — create one or join with a code below.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/app/groups/${g.id}`}
                  className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
                >
                  <span className="font-medium">{g.name}</span>
                  <span className="text-xs text-neutral-500">
                    {g.role === "host" ? "Host" : "Member"} · {g.currency}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <form onSubmit={createGroup} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New group name"
          maxLength={80}
          className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
        >
          Create
        </button>
      </form>

      <form onSubmit={joinGroup} className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Join with invite code"
          maxLength={16}
          className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm uppercase tracking-wider outline-none focus:border-neutral-600"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 transition hover:bg-neutral-900 disabled:opacity-50"
        >
          Join
        </button>
      </form>
    </div>
  );
}
