import { Chip, Logo } from "@/lib/chip";
import { seatsAround } from "@/lib/seats";

import { useMotion } from "../motion";
import { PLAYERS, THURSDAY } from "../people";
import { Stage } from "../Stage";

const RING = seatsAround(PLAYERS.length, { x: 66, y: 214, width: 300, height: 300, radius: 150 });

/** Everybody around the app's own chip. */
export function Close() {
  const { land, rise, drop } = useMotion();
  return (
    <Stage table={THURSDAY}>
      <svg viewBox="0 0 432 768" className="absolute inset-0">
        <circle cx="216" cy="364" r="150" fill="#00000026" stroke="#fff" strokeOpacity=".3" strokeWidth="2" />
      </svg>
      {PLAYERS.map((p, i) => (
        <span
          key={p.user_id}
          className="absolute -mt-8 -ml-8 flex"
          style={{ left: RING[i].x, top: RING[i].y, ...drop(0.12 + i * 0.04) }}
        >
          <Chip id={p.user_id} name={p.display_name} size={64} />
        </span>
      ))}
      <span
        className="absolute top-[289px] left-[141px] flex"
        style={{ scale: String(0.5 + 0.5 * land(0.06)) }}
      >
        <Logo size={150} />
      </span>
      <div className="absolute inset-x-6 top-[580px] text-center">
        <p className="text-[54px] leading-none font-bold tracking-tight" style={rise(0.2)}>
          PokerNight
        </p>
        <p className="mt-3.5 text-[24px] text-ivory/85" style={rise(0.27)}>
          Your home game, settled.
        </p>
      </div>
    </Stage>
  );
}
