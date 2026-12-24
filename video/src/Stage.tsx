import { AbsoluteFill } from "remotion";

import { ChipColors } from "@/lib/chip";
import { clothFor } from "@/lib/palette";

import { OVERLAP, useMotion } from "./motion";
import { PLAYERS } from "./people";

/** The video is 1080 x 1920. On the stage it is a phone of 432 x 768, so that the app's
 *  components keep the sizes they have in the app. */
const SCALE = 2.5;

/** Round corners while something slides up, and none once it fills the screen. */
export function roundTop(away: number) {
  const round = 30 * Math.min(1, away * 8);
  return `${round}px ${round}px 0 0`;
}

/** A scene: the cloth of a table, or the dark room. It slides over the scene before it. */
export function Stage({
  table,
  still = false,
  children,
}: {
  table?: { id: string };
  /** Stays where it is, because the scene before it was at the same table. */
  still?: boolean;
  children: React.ReactNode;
}) {
  const { go } = useMotion();
  const away = still ? 0 : 1 - go(0, OVERLAP);
  return (
    <AbsoluteFill>
      <div
        className={`relative h-[768px] w-[432px] origin-top-left overflow-hidden font-sans text-ivory ${
          table ? "cloth" : "bg-room"
        }`}
        style={
          {
            "--cloth": table && clothFor(table.id).background,
            transform: `scale(${SCALE}) translateY(${away * 100}%)`,
            borderRadius: roundTop(away),
            boxShadow: "0 -10px 40px #0009", // an edge, also between two green tables
          } as React.CSSProperties
        }
      >
        <ChipColors ids={PLAYERS.map((p) => p.user_id)}>{children}</ChipColors>
      </div>
    </AbsoluteFill>
  );
}

/** What the scene says. Most people watch without sound, so it is there almost at once. */
export function Headline({
  children,
  sub,
  from = 0.03,
  until,
}: {
  children: React.ReactNode;
  sub?: React.ReactNode;
  from?: number;
  /** When it makes room for the next one. */
  until?: number;
}) {
  const { go, rise } = useMotion();
  const gone = until === undefined ? 0 : go(until, 8);
  return (
    <div className="absolute inset-x-7 top-13" style={{ opacity: 1 - gone }}>
      <h1 className="text-[37px] leading-[1.08] font-bold tracking-tight text-balance" style={rise(from)}>
        {children}
      </h1>
      {sub && (
        <p className="mt-2.5 text-[19px] leading-snug text-ivory/80" style={rise(from + 0.04)}>
          {sub}
        </p>
      )}
    </div>
  );
}
