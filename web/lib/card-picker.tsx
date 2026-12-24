"use client";

import { useEffect, useRef } from "react";

import { ICON } from "@/lib/button";
import { RANKS, SUITS, type Suit, cardName } from "@/lib/cards";
import { Icon } from "@/lib/icons";
import { PlayingCard } from "@/lib/playing-card";

/** The places for somebody's cards, or for the board. Tap a card to change it, or a
 *  free place to fill it. */
export function CardSlots({
  label,
  cards,
  size,
  active,
  width,
  onSelect,
}: {
  label: string; // for screen readers, e.g. "Board"
  cards: string[];
  size: number;
  active: number | null; // where the next tapped card goes
  width: number | string;
  onSelect: (index: number) => void;
}) {
  const activeRef = useRef<HTMLButtonElement>(null);

  // Keep the place being filled in view, above the deck (see scroll-mb below).
  useEffect(() => {
    if (active !== null) activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);

  return Array.from({ length: Math.max(size, cards.length) }, (_, i) => {
    const card = cards[i];
    return (
      <button
        key={i}
        ref={active === i ? activeRef : undefined}
        type="button"
        // Cards stay packed to the left, so every free place means "the next one".
        onClick={() => onSelect(Math.min(i, cards.length))}
        aria-label={`${label}, card ${i + 1}: ${card ? cardName(card) : "empty"}`}
        style={{ width }}
        className={`flex shrink-0 scroll-mt-20 scroll-mb-[27rem] rounded-[12%/9%] ${
          active === i ? "ring-3 ring-ivory" : ""
        }`}
      >
        {card ? (
          <PlayingCard card={card} width="100%" />
        ) : (
          <span className="aspect-[5/7] w-full rounded-[12%/9%] border-2 border-dashed border-current bg-black/15 opacity-50" />
        )}
      </button>
    );
  });
}

const HIGH_TO_LOW = [...RANKS].reverse();
const DECK: Suit[] = ["S", "H", "C", "D"]; // black and red by turns

/** A deck to tap cards from, one tap each. Those already dealt can't be dealt again. */
export function CardPicker({
  label,
  used,
  onPick,
  onRemove,
  children,
}: {
  label: React.ReactNode; // where the next card goes, e.g. "Board, card 2 of 5"
  used: ReadonlySet<string>;
  onPick: (card: string) => void;
  onRemove?: () => void; // given only when there is a card to take away
  /** Next to the label, e.g. a "Done" button. */
  children?: React.ReactNode;
}) {
  return (
    <div role="group" aria-label="Pick a card">
      <div className="mb-3 flex min-h-11 items-center gap-1">
        <p className="min-w-0 flex-1 truncate font-medium">{label}</p>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Take this card away"
            className={ICON}
          >
            <Icon name="trash" size={20} />
          </button>
        )}
        {children}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:grid-cols-13">
        {DECK.map((suit) => [
          ...HIGH_TO_LOW.map((rank) => (
            <button
              key={rank + suit}
              type="button"
              aria-label={cardName(rank + suit)}
              disabled={used.has(rank + suit)}
              onClick={() => onPick(rank + suit)}
              className={`flex h-9 items-center justify-center gap-px rounded-lg bg-card text-[17px] font-bold transition enabled:active:scale-95 disabled:opacity-15 sm:h-14 sm:flex-col ${
                SUITS[suit].red ? "text-card-red" : "text-card-black"
              }`}
            >
              {rank}
              <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">
                <path d={SUITS[suit].path} />
              </svg>
            </button>
          )),
          // On a phone 13 cards leave a hole in the second row of seven.
          <span key={suit} className="sm:hidden" />,
        ])}
      </div>
    </div>
  );
}
