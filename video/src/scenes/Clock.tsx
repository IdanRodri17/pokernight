import { Dial } from "@/app/app/sessions/[id]/tournament/dial";
import { type Level, blinds } from "@/lib/blinds";
import { ON_CLOTH } from "@/lib/button";
import { countdown } from "@/lib/clock";

import { useMotion } from "../motion";
import { OFFICE } from "../people";
import { Headline, Stage } from "../Stage";

const level = (small_blind: number): Level => ({
  is_break: false,
  small_blind,
  big_blind: 2 * small_blind,
  ante: 0,
  duration_min: 15,
});
const LEVELS = [level(200), level(300), level(400)];
const FIRST = 6;
const LENGTH = 15 * 60_000;
const UP = 0.56; // the blinds go up

/** Fifteen minutes in a few seconds: the time runs out, and the blinds go up. */
export function Clock() {
  const { between, past, drop } = useMotion();
  const up = past(UP);
  const left = up
    ? LENGTH - 20_000 * between(UP + 0.05, 1)
    : LENGTH * 0.62 * (1 - between(0.1, UP));
  const now = up ? 1 : 0;

  return (
    <Stage table={OFFICE}>
      <Headline sub="Blinds that fit your evening, and the prizes.">
        It runs your tournament, too.
      </Headline>
      <div
        className="absolute inset-x-0 top-[212px] flex flex-col items-center text-center"
        style={{ "--dial": "310px" } as React.CSSProperties}
      >
        <Dial left={left / LENGTH}>
          <p className="text-[21px] font-medium text-ivory/80">Level {FIRST + now}</p>
          <p className="text-[78px] leading-none font-bold tracking-tight tabular-nums">
            {countdown(left)}
          </p>
          <p className="min-h-[1.5em]" />
        </Dial>
        <p className="mt-5 text-[19px] text-ivory/80">Blinds</p>
        <p
          className="text-[66px] leading-tight font-bold tracking-tight tabular-nums"
          style={up ? drop(UP, 1.25) : undefined}
        >
          {blinds(LEVELS[now])}
        </p>
        <p className="text-[19px] text-ivory/80">
          Then <span className="font-semibold text-ivory">{blinds(LEVELS[now + 1])}</span>
        </p>
        <p className={`${ON_CLOTH} mt-4 text-[17px]!`}>4 of 6 left, ₪700 in the pot</p>
      </div>
    </Stage>
  );
}
