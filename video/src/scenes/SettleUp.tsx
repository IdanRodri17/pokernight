import { PRIMARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { formatMinor } from "@/lib/money";
import type { Person } from "@/lib/people";
import { nightSummary } from "@/lib/share-text";
import { WinnerCard } from "@/lib/winner-card";

import { useMotion } from "../motion";
import { DANA, DANIEL, IDAN, MOSHE, NOA, OMER, THURSDAY } from "../people";
import { Headline, Stage, roundTop } from "../Stage";

const RESULTS: [Person, number][] = [
  [IDAN, 190_00],
  [OMER, 35_00],
  [NOA, 0],
  [DANIEL, -30_00],
  [DANA, -60_00],
  [MOSHE, -135_00],
];
const PAYMENTS: [Person, Person, number][] = [
  [MOSHE, IDAN, 135_00],
  [DANA, IDAN, 55_00],
  [DANIEL, OMER, 30_00],
  [DANA, OMER, 5_00],
];

/** Written by the app itself. */
const MESSAGE = nightSummary(
  {
    type: "cash",
    title: null,
    group_name: THURSDAY.name,
    played_on: "2026-12-24",
    currency: "ILS",
    players: RESULTS.map(([p, net]) => ({ display_name: p.display_name, net })),
  },
  PAYMENTS.map(([from, to, amount]) => ({
    from_name: from.display_name,
    to_name: to.display_name,
    amount,
    status: "pending",
  })),
);

const SEND = 0.5;

/** The end of the night: who won, who pays whom, and the message that says so. */
export function SettleUp() {
  const { go, rise, press } = useMotion();
  const chat = go(SEND + 0.03, 16);
  return (
    <Stage>
      <Headline until={SEND + 0.02}>Who pays whom, worked out for you.</Headline>
      <div className="absolute inset-x-5 top-[172px]">
        <div style={rise(0.06)}>
          <WinnerCard
            id={IDAN.user_id}
            name={IDAN.display_name}
            line="You take the night"
            result="+₪190"
          />
        </div>
        <section className="mt-4 rounded-[28px] bg-panel px-5 pt-5 pb-5" style={rise(0.12)}>
          <h2 className="text-xl font-semibold tracking-tight">{PAYMENTS.length} payments left</h2>
          <ul className="mt-2">
            {PAYMENTS.map(([from, to, amount], i) => (
              <li
                key={i}
                className="flex min-h-15 items-center gap-1.5 py-1.5"
                style={rise(0.17 + i * 0.04, 8)}
              >
                <Chip id={from.user_id} name={from.display_name} size={42} />
                <Icon name="arrow" size={18} className="text-muted" />
                <Chip id={to.user_id} name={to.display_name} size={42} />
                <span className="ml-2 flex-1 text-[18px] text-muted">
                  <bdi>{from.display_name}</bdi> pays <bdi>{to === IDAN ? "you" : to.display_name}</bdi>
                </span>
                <span className="text-[21px] font-semibold tabular-nums">
                  {formatMinor(amount, "ILS")}
                </span>
              </li>
            ))}
          </ul>
          <div className={`${PRIMARY} mt-3 w-full text-[19px]`} style={press(SEND)}>
            Send on WhatsApp
          </div>
        </section>
      </div>

      {/* The group chat */}
      <div
        className="absolute inset-0 bg-[#0b141a]"
        style={{ translate: `0 ${(1 - chat) * 100}%`, borderRadius: roundTop(1 - chat) }}
      >
        <Headline from={SEND + 0.05}>One tap, and the whole group knows.</Headline>
        <div
          className="absolute top-[178px] right-5 left-12 rounded-2xl rounded-tr-md bg-[#005c4b] px-4.5 py-4 text-[19px] leading-[1.42] whitespace-pre-line"
          style={rise(SEND + 0.08)}
        >
          {MESSAGE}
        </div>
      </div>
    </Stage>
  );
}
