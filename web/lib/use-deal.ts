"use client";

import { useState } from "react";

import {
  type Slot,
  type Table,
  cardsInPlay,
  maxPlayers,
  nextSlot,
  placeCard,
  removeCard,
  withHoleCards,
} from "@/lib/card-slots";
import { type GameType, holeCardsFor } from "@/lib/games";

/** The cards on the table while they are being filled in, and where the next one goes. */
export function useDeal(
  start: Table,
  { game: firstGame = "holdem", first }: { game?: GameType; first: Slot | null },
) {
  const [game, setGame] = useState(firstGame);
  const [table, setTable] = useState(start);
  const [{ slot, fixing }, setPlace] = useState({ slot: first, fixing: false });
  const holeCards = holeCardsFor(game);
  const goTo = (next: Slot | null, fix = false) => setPlace({ slot: next, fixing: fix });
  const isFilled = ({ row, index }: Slot) =>
    index < (row === "board" ? table.board : table.hands[row]).length;

  return {
    game,
    holeCards,
    table,
    slot,
    used: cardsInPlay(table),
    full: table.hands.length >= maxPlayers(holeCards),

    /** Everybody keeps the cards they can have in the other game. */
    changeGame(next: GameType) {
      const size = holeCardsFor(next);
      const kept = withHoleCards(table, size);
      setGame(next);
      setTable(kept);
      goTo(nextSlot(kept, size, 0));
    },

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
