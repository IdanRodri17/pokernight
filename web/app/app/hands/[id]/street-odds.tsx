import { percent } from "@/lib/odds";

export type StreetEquity = { flop?: number; turn?: number };
export type BadBeat = { seat: number; street: string; equity: number };
type Player = { name: string; won: boolean; equity_by_street: StreetEquity | null };

/** Every player's chance of winning on each street, led by the bad beat if there was one. */
export function StreetOdds({ players, badBeat }: { players: Player[]; badBeat: BadBeat | null }) {
  const streets = (["flop", "turn"] as const).filter((street) =>
    players.some((p) => p.equity_by_street?.[street] !== undefined),
  );
  if (streets.length === 0) return null;

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-neutral-400">How the odds moved</h2>
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
        {badBeat && (
          <div className="mb-4 border-b border-neutral-800 pb-4 text-center">
            <p className="text-5xl font-bold tabular-nums tracking-tight text-red-300">
              {percent(badBeat.equity)}
            </p>
            <p className="mt-2 text-sm text-neutral-300">
              <bdi className="font-semibold">{players[badBeat.seat].name}</bdi>&apos;s chance of
              winning on the {badBeat.street}. Not this time.
            </p>
          </div>
        )}
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="text-xs capitalize text-neutral-500">
              <th className="w-2/5 pb-2 text-left font-medium">Player</th>
              {streets.map((street) => (
                <th key={street} className="pb-2 text-right font-medium">
                  {street}
                </th>
              ))}
              <th className="pb-2 text-right font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p, i) => (
              <tr key={i} className="align-top">
                <td className="truncate py-1.5 pr-2 font-medium">{p.name}</td>
                {streets.map((street) => (
                  <Chance key={street} value={p.equity_by_street?.[street]} won={p.won} />
                ))}
                <td className={`py-1.5 text-right ${p.won ? "text-amber-300" : "text-neutral-500"}`}>
                  {p.won ? "Won" : "Lost"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Chance({ value, won }: { value?: number; won: boolean }) {
  if (value === undefined) return <td />;
  return (
    <td className="py-1.5 pl-3 text-right tabular-nums">
      {percent(value)}
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <div
          className={`h-full rounded-full ${won ? "bg-amber-400" : "bg-neutral-500"}`}
          style={{ width: `${value * 100}%` }}
        />
      </div>
    </td>
  );
}
