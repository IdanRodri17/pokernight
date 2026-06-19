"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { GalleryHand, HandGalleryGrid } from "@/lib/hand-gallery";

export function MyMedia() {
  const { data } = useSession();
  const token = data?.accessToken;
  const [hands, setHands] = useState<GalleryHand[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/me/hands`, token);
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setHands(body);
      setError("");
    } else {
      setHands([]);
      setError(apiError(body, "Couldn't load your hands"));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Your groups
      </Link>

      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">🖼️ My hands</h1>
        <Link
          href="/app/me/media/log"
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400"
        >
          + Log a hand
        </Link>
      </div>
      <p className="text-sm text-neutral-500">
        Your personal folder — hands you log here, plus any group hand you ticked “save to my
        folder”.
      </p>

      {error ? (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      ) : hands === null ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : (
        <HandGalleryGrid
          hands={hands}
          token={token}
          emptyHint="No hands yet — tap “Log a hand” to add one."
        />
      )}
    </main>
  );
}
