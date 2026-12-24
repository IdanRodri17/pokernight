import { Chip, Logo } from "@/lib/chip";
import { HOUSE_CLOTH } from "@/lib/palette";
import type { Person } from "@/lib/people";

import { useMotion } from "../motion";
import { DANA, MOSHE, OMER } from "../people";
import { Stage, roundTop } from "../Stage";

const CHAT: { from: Person; text: string; at: number }[] = [
  { from: MOSHE, text: "So who owes whom?", at: 0.04 },
  { from: DANA, text: "Was I in for 100 or 200?", at: 0.14 },
  { from: OMER, text: "And my straight beats a flush, right?", at: 0.24 },
];

/** The end of every home game, and the app that knows the answers. */
export function Hook() {
  const { go, land, rise } = useMotion();
  const cloth = 1 - go(0.58, 16);
  return (
    <Stage still>
      {/* Already there in the first frame: it is the picture people see before they press play. */}
      <h1 className="absolute inset-x-7 top-[150px] text-[42px] leading-[1.08] font-bold tracking-tight">
        Every poker night ends like this:
      </h1>
      <ul className="absolute inset-x-7 top-[290px] flex flex-col gap-4">
        {CHAT.map(({ from, text, at }) => (
          <li key={text} className="flex items-end gap-2.5" style={rise(at)}>
            <Chip id={from.user_id} name={from.display_name} size={44} />
            <p className="rounded-3xl rounded-bl-lg bg-raised px-4.5 py-3 text-[21px] leading-snug">
              {text}
            </p>
          </li>
        ))}
      </ul>

      <div
        className="cloth absolute inset-0 flex flex-col items-center justify-center"
        style={
          {
            "--cloth": HOUSE_CLOTH.background,
            translate: `0 ${cloth * 100}%`,
            borderRadius: roundTop(cloth),
          } as React.CSSProperties
        }
      >
        <div style={{ scale: String(0.5 + 0.5 * land(0.62)), rotate: `${(1 - land(0.62)) * -120}deg` }}>
          <Logo size={150} />
        </div>
        <p className="mt-7 text-[52px] leading-none font-bold tracking-tight" style={rise(0.66)}>
          PokerNight
        </p>
        <p className="mt-4 text-[23px] text-ivory/85" style={rise(0.71)}>
          has the answers.
        </p>
      </div>
    </Stage>
  );
}
