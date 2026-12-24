import { Chip, EmptySeat } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { percent } from "@/lib/odds";
import { CHIPS } from "@/lib/palette";

/** Five of these fill the width of the board. */
export const BOARD_CARD = "calc((100% - 2rem) / 5)";
export const SEAT_CARD = 48;

/** A showdown on the cloth: one player at the top, the board in the middle, and
 *  everybody else below it. */
export function HandTable({
  board,
  pot,
  seats,
  children,
}: {
  board: React.ReactNode; // cards of BOARD_CARD width
  pot?: string | false;
  seats: React.ReactNode[]; // a HandSeat for every player
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 pt-3 pb-4">
      {seats[0]}
      <div>
        <div className="flex justify-center gap-2">{board}</div>
        {pot && (
          <p className="mx-auto mt-3 w-fit rounded-full bg-black/25 px-4 py-1.5 text-[15px]">
            <strong className="font-semibold">{pot}</strong> in the pot
          </p>
        )}
      </div>
      {seats.slice(1)}
      {children}
    </div>
  );
}

/** What somebody is called until they get a name. */
export const seatName = (seat: number) => `Player ${seat + 1}`;
const seatNumber = (name: string) => name.match(/^Player (\d+)$/)?.[1];

/** When somebody leaves, whoever has no name moves up: "Player 3" is now "Player 2". */
export const renumber = <S extends { name: string }>(seats: S[]): S[] =>
  seats.map((seat, i) => (seatNumber(seat.name) ? { ...seat, name: seatName(i) } : seat));

/** Anybody at a showdown. Without a name they carry the number of their seat. */
export function SeatChip({ id, name, size }: { id?: string | null; name: string; size: number }) {
  const number = seatNumber(name);
  return number ? (
    <Chip name={number} look={CHIPS[(Number(number) - 1) % CHIPS.length]} size={size} />
  ) : (
    <Chip id={id} name={name} size={size} />
  );
}

/** One player at a showdown. The winner shines. Omaha's four to six cards get a line of
 *  their own, and shrink on a small phone. */
export function HandSeat({
  id,
  name,
  made,
  won,
  chance,
  stale = false,
  onName,
  children,
}: {
  id?: string | null;
  name: string;
  made?: string | null; // e.g. "Two Pair"
  won: boolean;
  /** From 0 to 1, while cards are still to come; null when it isn't known. */
  chance?: number | null;
  stale?: boolean; // the chance belongs to the cards from before
  /** Lets people say who this is. */
  onName?: () => void;
  children: React.ReactNode; // their cards
}) {
  const nameless = onName && seatNumber(name);
  const who = (
    <>
      {nameless ? <EmptySeat size={44} /> : <SeatChip id={id} name={name} size={44} />}
      <span className="min-w-0 text-left">
        <span className="flex items-center gap-1.5 font-semibold">
          <bdi className="truncate">{name}</bdi>
          {onName && <Icon name="pencil" size={14} className="opacity-60" />}
        </span>
        {(made || nameless) && (
          <span className="block truncate text-sm">{made ?? "Tap to say who"}</span>
        )}
      </span>
    </>
  );

  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-3xl px-3.5 py-3 ${
        won ? "foil shadow-[0_14px_34px_-14px_#d9a53688]" : "bg-black/25"
      }`}
    >
      {onName ? (
        <button
          type="button"
          onClick={onName}
          className="flex min-w-40 flex-1 items-center gap-3 rounded-2xl"
        >
          {who}
        </button>
      ) : (
        <div className="flex min-w-40 flex-1 items-center gap-3">{who}</div>
      )}
      <div className="flex min-w-0 gap-1.5 *:min-w-0 *:shrink">{children}</div>
      {chance !== undefined && <ChanceBar name={name} chance={chance} stale={stale} />}
    </div>
  );
}

/** On a line of its own, so everybody's bars start and end at the same place. */
function ChanceBar({
  name,
  chance,
  stale,
}: {
  name: string;
  chance: number | null;
  stale: boolean;
}) {
  const share = (chance ?? 0) * 100;
  return (
    <div
      role="meter"
      aria-label={`${name}'s chance to win`}
      aria-valuenow={Math.round(share)}
      aria-valuetext={chance === null ? "Not known yet" : percent(chance)}
      className={`flex w-full items-center gap-3 transition-opacity ${stale ? "opacity-50" : ""}`}
    >
      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/30">
        <span
          className="block h-full rounded-full bg-current transition-[width] duration-300"
          style={{ width: `${share}%` }}
        />
      </span>
      <span className="min-w-13 text-right text-[22px] leading-none font-bold tabular-nums">
        {chance === null ? "–" : percent(chance)}
      </span>
    </div>
  );
}
