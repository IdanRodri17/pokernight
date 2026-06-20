"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { FELT_SOFT } from "@/lib/felt";

import { FeedSection } from "./feed-section";
import { HandsSection } from "./hands-section";
import { Leaderboard } from "./leaderboard";
import { SessionsSection } from "./sessions-section";

type Member = {
  user_id: string;
  display_name: string;
  role: string;
  status: string;
  is_guest: boolean;
};

type Detail = {
  id: string;
  name: string;
  invite_code: string;
  currency: string;
  members: Member[];
};

export function GroupDashboard({ groupId }: { groupId: string }) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const myId = session?.user?.id;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [renaming, setRenaming] = useState("");
  const [copied, setCopied] = useState(false);
  const [guestName, setGuestName] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/groups/${groupId}`, token);
    if (res.ok) {
      const d: Detail = await res.json();
      setDetail(d);
      setRenaming(d.name);
    } else if (res.status === 404) {
      setNotFound(true);
    }
  }, [token, groupId]);

  useEffect(() => {
    load();
  }, [load]);

  const me = detail?.members.find((m) => m.user_id === myId);
  const isHost = me?.role === "host";

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    if (!renaming.trim() || renaming.trim() === detail?.name) return;
    const res = await apiFetch(`/groups/${groupId}`, token, {
      method: "PATCH",
      body: JSON.stringify({ name: renaming.trim() }),
    });
    if (res.ok) load();
  }

  async function removeMember(uid: string) {
    const res = await apiFetch(`/groups/${groupId}/members/${uid}`, token, {
      method: "DELETE",
    });
    if (res.ok) load();
  }

  async function addGuest(e: React.FormEvent) {
    e.preventDefault();
    const name = guestName.trim();
    if (!name) return;
    const res = await apiFetch(`/groups/${groupId}/members/guest`, token, {
      method: "POST",
      body: JSON.stringify({ display_name: name }),
    });
    if (res.ok) {
      setGuestName("");
      load();
    }
  }

  function copyCode() {
    if (detail) navigator.clipboard?.writeText(detail.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">
          This group doesn&apos;t exist or you&apos;re not a member.
        </p>
        <Link href="/app" className="text-sm text-emerald-400 hover:underline">
          ← Back to your groups
        </Link>
      </main>
    );
  }

  if (!detail) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
        <p className="text-sm text-neutral-600">Loading…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Your groups
      </Link>

      {isHost ? (
        <form onSubmit={rename} className="flex gap-2">
          <input
            value={renaming}
            onChange={(e) => setRenaming(e.target.value)}
            maxLength={80}
            className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-lg font-bold outline-none focus:border-neutral-600"
          />
          <button
            type="submit"
            className="rounded-lg border border-neutral-700 px-3 text-sm text-neutral-300 transition hover:bg-neutral-900"
          >
            Save
          </button>
        </form>
      ) : (
        <h1 className="text-2xl font-bold tracking-tight">{detail.name}</h1>
      )}

      <div className="rounded-xl border border-emerald-900/30 p-4" style={{ background: FELT_SOFT }}>
        <p className="text-xs text-neutral-500">Invite code · {detail.currency}</p>
        <div className="mt-1 flex items-center gap-3">
          <span className="font-mono text-xl tracking-[0.3em] text-emerald-300">
            {detail.invite_code}
          </span>
          <button
            onClick={copyCode}
            className="rounded-md border border-neutral-700 px-2 py-1 text-xs text-neutral-300 transition hover:bg-neutral-800"
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
        <p className="mt-1 text-xs text-neutral-600">
          Share this so friends can join.
        </p>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">
          Members ({detail.members.length})
        </h2>
        <ul className="flex flex-col gap-2">
          {detail.members.map((m) => (
            <li
              key={m.user_id}
              className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3"
            >
              <span className="flex items-center gap-2">
                <span className="font-medium">{m.display_name}</span>
                {m.role === "host" && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                    Host
                  </span>
                )}
                {m.is_guest && (
                  <span className="rounded-full bg-neutral-700/50 px-2 py-0.5 text-[10px] font-semibold uppercase text-neutral-300">
                    Guest
                  </span>
                )}
              </span>
              {isHost && m.user_id !== myId && (
                <button
                  onClick={() => removeMember(m.user_id)}
                  className="text-xs text-red-400/80 transition hover:text-red-400"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        {isHost && (
          <form onSubmit={addGuest} className="mt-2 flex gap-2">
            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Add a guest player (name only)"
              maxLength={80}
              className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
            />
            <button
              type="submit"
              className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 transition hover:bg-neutral-900"
            >
              + Guest
            </button>
          </form>
        )}
      </section>

      <SessionsSection groupId={groupId} currency={detail.currency} />

      <Leaderboard groupId={groupId} currency={detail.currency} />

      <HandsSection groupId={groupId} currency={detail.currency} />

      <FeedSection groupId={groupId} currency={detail.currency} />
    </main>
  );
}
