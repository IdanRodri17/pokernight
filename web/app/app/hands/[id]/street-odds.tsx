import { SeatChip } from "@/lib/hand-table";
import { percent } from "@/lib/odds";

export type StreetEquity = { flop?: number; turn?: number };
export type BadBeat = { seat: number; street: string; equity: number };
type Player = {
  user_id: string | null;
  name: string;
  won: boolean;
  equity_by_street: StreetEquity | null;
};

const STREETS = { flop: "Flop", turn: "Turn" } as const;

/** Every player's chance to win on each street, led by the bad beat if there was one. */
export function StreetOdds({ players, badBeat }: { players: Player[]; badBeat: BadBeat | null }) {
  const streets = (["flop", "turn"] as const).filter((street) =>
    players.some((p) => p.equity_by_street?.[street] !== undefined),
  );
  if (streets.length === 0) return null;
  const winners = players.filter((p) => p.won).length;

  return (
    <section className="rounded-3xl bg-panel p-5">
      <h2 className="text-lg font-semibold tracking-tight">How the odds moved</h2>
      {badBeat && (
        <p className="mt-2 mb-4 text-[15px] text-muted">
          <strong className="block text-[42px] leading-tight font-bold tracking-tight text-ivory tabular-nums">
            {percent(badBeat.equity)}
          </strong>
          That was <bdi>{players[badBeat.seat].name}</bdi>&apos;s chance on the {badBeat.street}. Not
          this time.
        </p>
      )}
      <table className="mt-2 w-full table-fixed text-[15px]">
        <thead>
          <tr className="text-sm text-muted">
            <th className="pb-1 text-left font-medium">
              <span className="sr-only">Player</span>
            </th>
            {streets.map((street) => (
              <th key={street} className="w-12 pb-1 text-right font-medium">
                {STREETS[street]}
              </th>
            ))}
            {winners > 0 && <th className="w-12 pb-1 text-right font-medium">River</th>}
          </tr>
        </thead>
        <tbody>
          {players.map((p, i) => (
            <tr key={i}>
              <td className="py-1.5">
                <span className="flex items-center gap-2 font-medium">
                  <SeatChip id={p.user_id} name={p.name} size={30} />
                  <bdi className="truncate">{p.name}</bdi>
                </span>
              </td>
              {streets.map((street) => {
                const chance = p.equity_by_street?.[street];
                return (
                  <td key={street} className="text-right tabular-nums">
                    {chance !== undefined && percent(chance)}
                  </td>
                );
              })}
              {winners > 0 && (
                <td className={`text-right ${p.won ? "font-semibold" : "text-muted"}`}>
                  {!p.won ? "Lost" : winners > 1 ? "Split" : "Won"}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
