"use client";

import Link from "next/link";
import { useState } from "react";

import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

type Group = {
  id: string;
  name: string;
  invite_code: string;
  currency: string;
  role: string | null;
};

/** The invite code, also when someone pastes the whole link. */
const codeFrom = (text: string) => text.trim().split("/").at(-1)!.slice(0, 16).toUpperCase();

export function Groups() {
  const { data: groups, error: loadError, mutate } = useApi<Group[]>("/groups");
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  function createGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    run(async () => {
      await send("POST", "/groups", { name: name.trim() });
      setName("");
      await mutate();
    });
  }

  function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    run(async () => {
      await send("POST", "/groups/join", { invite_code: code.trim() });
      setCode("");
      await mutate();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">Your groups</h2>
        {loadError ? (
          <ErrorNote>{loadError.message}</ErrorNote>
        ) : !groups ? (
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

      {error && <ErrorNote>{error}</ErrorNote>}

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
          onChange={(e) => setCode(codeFrom(e.target.value))}
          placeholder="Invite code or link"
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
