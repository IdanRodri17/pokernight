"use client";

import { useState } from "react";

import {
  type Slot,
  type Table,
  cardsInPlay,
  nextSlot,
  placeCard,
  removeCard,
} from "@/lib/card-slots";

/** The cards on the table while they are being filled in, and where the next one goes. */
export function useDeal(start: Table, { holeCards = 2, first }: { holeCards?: number; first: Slot | null }) {
  const [table, setTable] = useState(start);
  const [{ slot, fixing }, setPlace] = useState({ slot: first, fixing: false });
  const goTo = (next: Slot | null, fix = false) => setPlace({ slot: next, fixing: fix });
  const isFilled = ({ row, index }: Slot) =>
    index < (row === "board" ? table.board : table.hands[row]).length;

  return {
    table,
    slot,
    used: cardsInPlay(table),

    /** Tapping a card while the deck is away means: only this one is wrong. */
    select(next: Slot | null) {
      goTo(next, next !== null && isFilled(next) && (slot === null || fixing));
    },

    /** Puts a card in the chosen place, and moves on to the next free one. */
    pick(card: string) {
      if (!slot) return;
      const after = placeCard(table, slot, card);
      setTable(after);
      goTo(fixing ? null : nextSlot(after, holeCards, slot.row));
    },

    /** Undefined when the chosen place is empty. */
    remove: slot && isFilled(slot) ? () => setTable(removeCard(table, slot)) : undefined,

    /** Someone else shows their cards. */
    addHand() {
      setTable({ ...table, hands: [...table.hands, []] });
      goTo({ row: table.hands.length, index: 0 });
    },

    removeHand(seat: number) {
      setTable({ ...table, hands: table.hands.filter((_, i) => i !== seat) });
      goTo(null);
    },

    /** Starts from other cards, e.g. those on a photo. */
    replace(cards: Table, next: Slot | null = null) {
      setTable(cards);
      goTo(next);
    },
  };
}

export type Deal = ReturnType<typeof useDeal>;
