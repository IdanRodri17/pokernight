"use client";

import { SMALL } from "@/lib/button";
import { CardPicker, CardSlots } from "@/lib/card-picker";
import { BOARD_SIZE, type Slot } from "@/lib/card-slots";
import { BOARD_CARD, HandSeat, HandTable, SEAT_CARD } from "@/lib/hand-table";
import type { Deal } from "@/lib/use-deal";

export type DealSeat = {
  id?: string | null;
  name: string;
  made?: string | null;
  won: boolean;
  chance?: number | null;
  stale?: boolean;
  onName?: () => void;
};

/** The table with places to put the cards in. Pair it with a DealPicker. */
export function DealTable({
  deal,
  seats,
  onSelect = deal.select,
  children,
}: {
  deal: Deal;
  seats: DealSeat[];
  onSelect?: (slot: Slot) => void;
  children?: React.ReactNode;
}) {
  const { table, slot, holeCards } = deal;
  const places = (row: Slot["row"], label: string, size: number, width: number | string) => (
    <CardSlots
      label={label}
      cards={row === "board" ? table.board : table.hands[row]}
      size={size}
      width={width}
      active={slot?.row === row ? slot.index : null}
      onSelect={(index) => onSelect({ row, index })}
    />
  );

  return (
    <HandTable
      board={places("board", "Board", BOARD_SIZE, BOARD_CARD)}
      seats={seats.map((seat, i) => (
        <HandSeat key={i} {...seat}>
          {places(i, seat.name, holeCards, SEAT_CARD)}
        </HandSeat>
      ))}
    >
      {children}
    </HandTable>
  );
}

/** The deck, for the chosen place. */
export function DealPicker({
  deal,
  names,
  children,
}: {
  deal: Deal;
  names: string[];
  /** Offered instead of "Done" while there are no cards yet. */
  children?: React.ReactNode;
}) {
  const { slot, used, holeCards, pick, remove, select } = deal;
  if (!slot) return null;
  const [who, size] =
    slot.row === "board" ? ["Board", BOARD_SIZE] : [names[slot.row], holeCards];

  return (
    <CardPicker
      label={
        <>
          <bdi>{who}</bdi>, card {slot.index + 1} of {size}
        </>
      }
      used={used}
      onPick={pick}
      onRemove={remove}
    >
      {used.size === 0 && children ? (
        children
      ) : (
        <button type="button" onClick={() => select(null)} className={SMALL}>
          Done
        </button>
      )}
    </CardPicker>
  );
}
