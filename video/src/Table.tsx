import { Chip, EmptySeat } from "@/lib/chip";
import { formatMinor } from "@/lib/money";
import { clothFor } from "@/lib/palette";
import { PokerTable, SEAT_CHIP } from "@/lib/poker-table";

import { IDAN, PLAYERS, THURSDAY } from "./people";

type Seat = {
  style?: React.CSSProperties;
  /** Nobody sits here yet. */
  free?: boolean;
  /** What they bought in for. */
  amount?: number;
};

/** Thursday's table from above, at the same place in every scene. */
export function Table({
  seats,
  children,
}: {
  seats: (index: number) => Seat;
  children: React.ReactNode;
}) {
  return (
    <div className="absolute inset-x-8 top-[182px]">
      <PokerTable
        felt={clothFor(THURSDAY.id).felt}
        seats={PLAYERS.map((p, i) => {
          const { style, free, amount } = seats(i);
          return {
            key: p.user_id,
            chip: (
              <span className="flex" style={style}>
                {free ? (
                  <EmptySeat size={SEAT_CHIP} />
                ) : (
                  <Chip id={p.user_id} name={p.display_name} size={SEAT_CHIP} />
                )}
              </span>
            ),
            label: free ? (
              "Free seat"
            ) : (
              <>
                <bdi>{p === IDAN ? "You" : p.display_name}</bdi>
                {amount !== undefined && (
                  <span className="font-medium text-ivory/80">{formatMinor(amount, "ILS")}</span>
                )}
              </>
            ),
          };
        })}
      >
        {children}
      </PokerTable>
    </div>
  );
}
