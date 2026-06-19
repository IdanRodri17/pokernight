"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { formatMinor } from "@/lib/money";
import { useCardImage } from "@/lib/use-card-image";

export type GalleryHand = {
  id: string;
  pot: number | null;
  currency: string; // per-hand: a personal folder can mix group currencies
  winning_hand: string | null;
  winner_name: string | null;
  location: string | null;
  created_at: string;
};

// One gallery tile: lazy-loads its card image when it scrolls into view, so a
// big folder doesn't fire dozens of requests at once.
function CardTile({ hand, token }: { hand: GalleryHand; token?: string }) {
  const { url, error, load } = useCardImage(hand.id, token);
  const ref = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !token) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        load();
      }
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hand.id, token]);

  const caption = [hand.location, hand.winner_name && `${hand.winner_name} won`]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      ref={ref}
      href={`/app/hands/${hand.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/60 transition hover:border-neutral-700"
    >
      <div className="flex aspect-[4/5] items-center justify-center bg-emerald-950/30">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={hand.winning_hand ?? "Hand card"}
            className="h-full w-full object-contain"
          />
        ) : error ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              load();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                load();
              }
            }}
            className="cursor-pointer px-3 text-center text-xs text-neutral-500 underline-offset-2 hover:text-neutral-300 hover:underline"
          >
            Couldn&apos;t load · tap to retry
          </span>
        ) : (
          <span className="text-xs text-neutral-700">Rendering…</span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 px-3 py-2">
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
          <span className="truncate">{caption || "Hand"}</span>
          <span className="shrink-0">{hand.created_at.slice(0, 10)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs">
          {hand.winning_hand ? (
            <span className="truncate text-amber-300/80">{hand.winning_hand}</span>
          ) : (
            <span />
          )}
          {hand.pot != null && (
            <span className="shrink-0 text-neutral-400">{formatMinor(hand.pot, hand.currency)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function HandGalleryGrid({
  hands,
  token,
  emptyHint,
}: {
  hands: GalleryHand[];
  token?: string;
  emptyHint: string;
}) {
  if (hands.length === 0) {
    return (
      <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-8 text-center text-sm text-neutral-500">
        {emptyHint}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {hands.map((h) => (
        <CardTile key={h.id} hand={h} token={token} />
      ))}
    </div>
  );
}
