"use client";

import useSWRImmutable from "swr/immutable";

import type { Table } from "@/lib/card-slots";
import { type ApiError, apiRequest, worthRetrying } from "@/lib/use-api";

type Seat = { hand_description: string; won: boolean };
type Showdown = { winning_hand: string; tie: boolean; players: Seat[] };

/**
 * Who wins with these cards? The API compares them as soon as everybody who shows has
 * all their cards, and again after every change, so an old winner can't stay next to
 * new cards. `seats` has null for a player who didn't show.
 */
export function useShowdown({ board, hands }: Table, holeCards = 2) {
  const shown = hands.filter((hand) => hand.length > 0);
  const complete =
    board.length >= 3 && shown.length >= 2 && shown.every((hand) => hand.length === holeCards);
  const cards = complete ? JSON.stringify({ board, hands: shown }) : null;

  const { data, error, isLoading } = useSWRImmutable<Showdown, ApiError>(
    cards && ["/hands/evaluate", cards],
    ([path, body]: [string, string]) => apiRequest(path, undefined, { method: "POST", body }),
    { shouldRetryOnError: worthRetrying },
  );

  const results = [...(data?.players ?? [])];
  return {
    seats: hands.map((hand) => (hand.length > 0 ? (results.shift() ?? null) : null)),
    busy: isLoading,
    error,
  };
}
