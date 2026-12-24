import { PRIMARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { formatMinor } from "@/lib/money";

import { useMotion } from "../motion";
import { IDAN, PLAYERS, THURSDAY } from "../people";
import { Headline, Stage } from "../Stage";
import { Table } from "../Table";

const BUY_IN = 100_00;
const paidAt = (i: number) => 0.14 + i * 0.05;
const REBUY = 0.66;

/** Everybody buys in, and the whole table sees the same numbers. */
export function Night() {
  const { go, past, rise, drop, press } = useMotion();
  const rebought = past(REBUY + 0.06);
  const inFor = (i: number) =>
    past(paidAt(i)) ? BUY_IN * (PLAYERS[i] === IDAN && rebought ? 2 : 1) : undefined;
  const total = PLAYERS.reduce((sum, _, i) => sum + (inFor(i) ?? 0), 0);
  const fly = go(REBUY, 12);

  return (
    <Stage table={THURSDAY} still>
      <Headline sub="On every phone at the table, right away.">Everybody sees who’s in for what.</Headline>
      <Table seats={(i) => ({ amount: inFor(i), style: past(paidAt(i)) ? undefined : { opacity: 0.55 } })}>
        <strong
          key={total}
          className="text-[50px] leading-none font-bold tracking-tight tabular-nums"
          style={rebought ? drop(REBUY + 0.06, 1.25) : undefined}
        >
          {formatMinor(total, "ILS")}
        </strong>
        <span className="mt-2 text-[17px] text-ivory/85">on the table</span>
      </Table>
      {fly > 0 && fly < 1 && (
        <span
          className="absolute left-1/2 flex"
          style={{ top: 545 - 175 * fly, translate: "-50% -50%", opacity: 1 - fly ** 4 }}
        >
          <Chip id={IDAN.user_id} name={IDAN.display_name} size={54} />
        </span>
      )}
      <div
        className="absolute inset-x-0 bottom-0 rounded-t-[30px] bg-room px-6 pt-5 pb-10"
        style={rise(0.5, 170)}
      >
        <p className="mb-3.5 text-[19px] font-semibold">
          You’re in for {formatMinor(rebought ? 2 * BUY_IN : BUY_IN, "ILS")}
        </p>
        <div className={`${PRIMARY} w-full text-[19px]`} style={press(REBUY - 0.02)}>
          Rebuy ₪100
        </div>
      </div>
    </Stage>
  );
}
