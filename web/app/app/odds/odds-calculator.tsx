"use client";

import Link from "next/link";
import { useState } from "react";

import { CardPicker, CardSlots } from "@/lib/card-picker";
import {
  BOARD_SIZE,
  cardsInPlay,
  placeCard,
  removeCard,
  type Slot,
  type Table,
} from "@/lib/card-slots";
import { FELT, FELT_INSET, RAIL } from "@/lib/felt";
import { GamePicker, type GameType, holeCardsFor } from "@/lib/games";
import { maxPlayers, type Odds, oddsPath, percent, type SeatOdds, slotAfter } from "@/lib/odds";
import { useApi } from "@/lib/use-api";

import { PotOdds } from "./pot-odds";

const EMPTY: Table = { board: [], hands: [[], []] };
const START: Slot = { row: 0, index: 0 };

const playerName = (seat: number, players: number) =>
  seat === 0 ? "You" : players > 2 ? `Player ${seat + 1}` : "Opponent";

export function OddsCalculator() {
  const [game, setGame] = useState<GameType>("holdem");
  const [table, setTable] = useState<Table>(EMPTY);
  const [slot, setSlot] = useState<Slot | null>(START);

  const holeCards = holeCardsFor(game);
  const players = table.hands.length;
  const path = oddsPath(game, holeCards, table);
  // Keep the last numbers on screen, dimmed, while the next ones are worked out.
  const { data, error, isLoading } = useApi<Odds>(path, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });
  const odds = path && !error && data?.seats.length === players ? data : undefined;

  function restart(nextGame: GameType = game) {
    setGame(nextGame);
    setTable(EMPTY);
    setSlot(START);
  }

  function pick(card: string) {
    if (!slot) return;
    const next = placeCard(table, slot, card);
    setTable(next);
    setSlot(slotAfter(next, holeCards, slot.row));
  }

  function remove() {
    if (!slot) return;
    setTable(removeCard(table, slot));
  }

  function removePlayer(seat: number) {
    setTable({ ...table, hands: table.hands.filter((_, i) => i !== seat) });
    setSlot(null);
  }

  const activeIn = (row: Slot["row"]) => (slot?.row === row ? slot.index : null);
  const cardUnderCursor =
    slot && (slot.row === "board" ? table.board : table.hands[slot.row])[slot.index];

  const seat = (i: number) => (
    <Seat
      key={i}
      name={playerName(i, players)}
      you={i === 0}
      odds={odds?.seats[i]}
      stale={isLoading}
      unknown={table.hands[i].length === 0}
      onRemove={i > 0 && players > 2 ? () => removePlayer(i) : undefined}
    >
      <CardSlots
        label={playerName(i, players)}
        cards={table.hands[i]}
        size={holeCards}
        active={activeIn(i)}
        onSelect={(index) => setSlot({ row: i, index })}
      />
    </Seat>
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/app" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← Home
      </Link>
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">🎲 Odds calculator</h1>
          <button
            type="button"
            onClick={() => restart()}
            className="rounded-lg border border-neutral-700 px-3 py-2.5 text-xs font-medium text-neutral-300 transition hover:bg-neutral-900"
          >
            Start over
          </button>
        </div>
        <p className="mt-1 text-sm text-neutral-400">
          Tap in the cards you know. Leave a hand empty if you don&apos;t.
        </p>
      </div>

      <GamePicker game={game} onChange={restart} />

      <div className="rounded-3xl p-1.5 shadow-xl" style={{ background: RAIL }}>
        <div
          className="flex flex-col gap-4 rounded-[1.3rem] p-4"
          style={{ background: FELT, boxShadow: FELT_INSET }}
        >
          {seat(0)}
          <div>
            <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-emerald-300/70">
              Community
            </p>
            <div className="flex justify-center">
              <CardSlots
                label="Board"
                cards={table.board}
                size={BOARD_SIZE}
                active={activeIn("board")}
                onSelect={(index) => setSlot({ row: "board", index })}
              />
            </div>
          </div>
          {table.hands.slice(1).map((_, i) => seat(i + 1))}
          {players < maxPlayers(holeCards) && (
            <button
              type="button"
              onClick={() => setTable({ ...table, hands: [...table.hands, []] })}
              className="py-1.5 text-sm text-emerald-400 hover:underline"
            >
              + Add a player
            </button>
          )}
        </div>
      </div>

      {error ? (
        <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">
          {error.message}
        </p>
      ) : (
        <p className="text-center text-xs text-neutral-500" aria-live="polite">
          {odds ? howSure(odds) : path ? "Working it out…" : whatIsMissing(table)}
        </p>
      )}

      <PotOdds equity={odds?.seats[0].equity} outs={odds?.seats[0].outs} />

      {slot && (
        <CardPicker
          label={
            slot.row === "board"
              ? `Board, card ${slot.index + 1} of ${BOARD_SIZE}`
              : `${playerName(slot.row, players)}, card ${slot.index + 1} of ${holeCards}`
          }
          used={cardsInPlay(table)}
          onPick={pick}
          onRemove={cardUnderCursor ? remove : undefined}
        />
      )}
    </main>
  );
}

function howSure({ deals, margin }: Odds): string {
  const count = deals.toLocaleString("en");
  if (margin === 0) return deals === 1 ? "The board is complete." : `Exact: all ${count} run-outs.`;
  return `Estimated from ${count} random deals, give or take ${(margin * 100).toFixed(1)} points.`;
}

function whatIsMissing({ board, hands }: Table): string {
  if (hands.every((hand) => hand.length === 0)) return "Start with your own cards.";
  if (board.length > 0 && board.length < 3) return "Finish the flop to see the odds.";
  return "Finish the hand to see the odds.";
}

function Seat({
  name,
  you,
  odds,
  stale,
  unknown,
  onRemove,
  children,
}: {
  name: string;
  you: boolean;
  odds?: SeatOdds;
  stale: boolean;
  unknown: boolean;
  onRemove?: () => void;
  children: React.ReactNode;
}) {
  const details = [
    unknown && !you ? "Unknown cards" : odds?.made,
    odds?.outs != null && `${odds.outs} ${odds.outs === 1 ? "out" : "outs"}`,
    odds && odds.tie >= 0.005 && `ties ${percent(odds.tie)}`,
  ].filter(Boolean);
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3">
      <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold">{name}</span>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${name}`}
                className="text-xs text-red-400 hover:underline"
              >
                Remove
              </button>
            )}
          </div>
          <p className="truncate text-xs text-neutral-400">{details.join(" · ")}</p>
        </div>
        {odds && (
          <span
            aria-label={`${name}: ${percent(odds.equity)} chance`}
            className={`text-3xl font-bold tabular-nums tracking-tight transition-opacity ${
              you ? "text-emerald-300" : "text-neutral-300"
            } ${stale ? "opacity-40" : ""}`}
          >
            {percent(odds.equity)}
          </span>
        )}
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-black/40" aria-hidden>
        <div
          className={`h-full rounded-full transition-[width] ${you ? "bg-emerald-400" : "bg-neutral-400"}`}
          style={{ width: `${(odds?.equity ?? 0) * 100}%` }}
        />
      </div>
      {children}
    </div>
  );
}
