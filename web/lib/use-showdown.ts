"use client";

import useSWRImmutable from "swr/immutable";

import { type ApiError, apiRequest, worthRetrying } from "@/lib/use-api";
import type { Deal } from "@/lib/use-deal";

type Seat = { hand_description: string; won: boolean };
type Showdown = { winning_hand: string; tie: boolean; players: Seat[] };

/**
 * Who wins with these cards? The API compares them as soon as everybody who shows has
 * all their cards, and again after every change, so an old winner can't stay next to
 * new cards. `seats` has null for a player who didn't show.
 */
export function useShowdown({ game, holeCards, table: { board, hands } }: Deal) {
  const shown = hands.filter((hand) => hand.length > 0);
  const complete =
    board.length >= 3 && shown.length >= 2 && shown.every((hand) => hand.length === holeCards);
  const cards = complete ? JSON.stringify({ game_type: game, board, hands: shown }) : null;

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
