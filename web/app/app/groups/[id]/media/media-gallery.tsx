"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { GalleryHand, HandGalleryGrid } from "@/lib/hand-gallery";

type GroupDetail = { name: string; currency: string };

export function MediaGallery({ groupId }: { groupId: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [hands, setHands] = useState<GalleryHand[] | null>(null);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const [gRes, hRes] = await Promise.all([
      apiFetch(`/groups/${groupId}`, token),
      apiFetch(`/groups/${groupId}/hands`, token),
    ]);
    if (gRes.status === 404) {
      setNotFound(true);
      return;
    }
    if (gRes.ok) setGroup(await gRes.json());
    const body = await hRes.json().catch(() => null);
    if (hRes.ok) {
      setHands(body);
      setError("");
    } else {
      setHands([]);
      setError(apiError(body, "Couldn't load the gallery"));
    }
  }, [token, groupId]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">This group doesn&apos;t exist or you&apos;re not a member.</p>
        <Link href="/app" className="text-sm text-emerald-400 hover:underline">
          ← Back to your groups
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-6 py-10">
      <Link
        href={`/app/groups/${groupId}`}
        className="text-sm text-neutral-500 hover:text-neutral-300"
      >
        ← {group ? group.name : "Back to the group"}
      </Link>

      <h1 className="text-2xl font-bold tracking-tight">🖼️ Hand gallery</h1>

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
          emptyHint="No hands logged yet — open a session and tap “Log the hand”."
        />
      )}
    </main>
  );
}
