"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

import { GalleryHand, HandGalleryGrid } from "@/lib/hand-gallery";
import { useApi } from "@/lib/use-api";

type GroupDetail = { name: string; currency: string };

export function MediaGallery({ groupId }: { groupId: string }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const { data: group, error: groupError } = useApi<GroupDetail>(`/groups/${groupId}`);
  const { data: hands, error } = useApi<GalleryHand[]>(`/groups/${groupId}/hands`);

  if (groupError?.status === 404) {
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
          {error.message}
        </p>
      ) : !hands ? (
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
