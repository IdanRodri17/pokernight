"use client";

import { useEffect, useRef } from "react";

import { cardSize, PlayingCard, RANKS, SUITS } from "@/lib/card-editor";

const HIGH_TO_LOW = [...RANKS].reverse();

/** A row of card slots. Tap a card to change it, or the empty slot to add one. */
export function CardSlots({
  label,
  cards,
  size,
  active,
  onSelect,
}: {
  label: string; // for screen readers, e.g. "Board"
  cards: string[];
  size: number;
  active: number | null; // the slot the next picked card goes to
  onSelect: (index: number) => void;
}) {
  const compact = label !== "Board" && size > 4;
  const activeRef = useRef<HTMLButtonElement>(null);

  // Keep the slot being filled in view, above the keyboard (see scroll-mb below).
  useEffect(() => {
    if (active !== null) activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);

  return (
    <div className={`flex flex-wrap ${compact ? "gap-1" : "gap-2"}`}>
      {Array.from({ length: Math.max(size, cards.length) }, (_, i) => {
        const card = cards[i];
        // Cards stay packed to the left, so every empty slot means "the next one".
        const target = Math.min(i, cards.length);
        const ring = active === i ? "ring-2 ring-emerald-400" : "";
        return (
          <button
            key={i}
            ref={active === i ? activeRef : undefined}
            type="button"
            onClick={() => onSelect(target)}
            aria-label={`${label}, card ${i + 1}: ${card ?? "empty"}`}
            className={`scroll-mt-20 scroll-mb-[26rem] rounded-lg transition ${ring}`}
          >
            {card ? (
              <PlayingCard card={card} compact={compact} />
            ) : (
              <span
                className={`block rounded-lg border border-dashed border-neutral-500/70 bg-black/20 ${cardSize(compact)}`}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** A 52-card keyboard that stays at the bottom of the screen: one tap per card.
 *  Cards already on the table can't be picked again. */
export function CardPicker({
  label,
  used,
  onPick,
  onRemove,
}: {
  label: string; // where the next card goes, e.g. "Board, card 2 of 5"
  used: ReadonlySet<string>;
  onPick: (card: string) => void;
  onRemove?: () => void; // shown only when the active slot holds a card
}) {
  return (
    <div
      role="group"
      aria-label="Pick a card"
      className="sticky bottom-2 z-10 rounded-xl border border-neutral-700 bg-neutral-900/95 p-2 shadow-xl backdrop-blur"
    >
      <p className="mb-1.5 truncate text-center text-xs text-neutral-400">{label}</p>
      <div className="grid grid-cols-7 gap-1">
        {SUITS.flatMap((suit) => {
          const red = suit.v === "H" || suit.v === "D";
          const keys = HIGH_TO_LOW.map((rank) => {
            const card = rank + suit.v;
            return (
              <button
                key={card}
                type="button"
                aria-label={card}
                disabled={used.has(card)}
                onClick={() => onPick(card)}
                className={`h-9 rounded-md border border-neutral-800 bg-neutral-950 text-sm font-semibold transition enabled:hover:border-neutral-600 disabled:opacity-20 ${
                  red ? "text-red-400" : "text-neutral-100"
                }`}
              >
                {rank}
                {suit.label}
              </button>
            );
          });
          // 13 ranks fill 7 + 6 cells; the last suit's spare cell is the delete key.
          keys.push(
            suit.v === "C" && onRemove ? (
              <button
                key="remove"
                type="button"
                aria-label="Remove card"
                onClick={onRemove}
                className="h-9 rounded-md border border-neutral-700 text-sm text-neutral-300 transition hover:bg-neutral-800"
              >
                ⌫
              </button>
            ) : (
              <span key={`${suit.v}-spare`} />
            ),
          );
          return keys;
        })}
      </div>
    </div>
  );
}
