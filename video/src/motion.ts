import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Frames that two scenes share while the next one slides over the last. */
export const OVERLAP = 14;

/** How a scene moves. Moments are parts of the scene, from 0 to 1, so the same scene fits
 *  the long cut and the short one. */
export function useMotion() {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const at = (moment: number) => Math.round(moment * (durationInFrames - OVERLAP));

  /** From 0 to 1, starting at a moment. */
  const go = (moment: number, frames = 14) =>
    interpolate(frame, [at(moment), at(moment) + frames], [0, 1], {
      ...CLAMP,
      easing: Easing.bezier(0.2, 0.9, 0.3, 1),
    });
  /** The same, evenly, between two moments. */
  const between = (from: number, to: number) =>
    interpolate(frame, [at(from), at(to)], [0, 1], CLAMP);
  /** Whether a moment has come. */
  const past = (moment: number) => frame >= at(moment);
  /** From 0 to 1 with a little bounce, like a chip that lands. */
  const land = (moment: number) =>
    spring({ frame: frame - at(moment), fps, config: { damping: 13, stiffness: 170 } });
  /** Comes up from below. */
  const rise = (moment: number, by = 24): React.CSSProperties => {
    const t = go(moment);
    return { opacity: t, translate: `0 ${(1 - t) * by}px` };
  };
  /** Falls onto the table. */
  const drop = (moment: number, from = 1.6): React.CSSProperties => ({
    opacity: go(moment, 5),
    scale: String(from - (from - 1) * land(moment)),
  });
  /** A button that is pressed for a moment. */
  const press = (moment: number): React.CSSProperties => {
    const t = interpolate(frame, [at(moment) - 4, at(moment), at(moment) + 6], [0, 1, 0], CLAMP);
    return { scale: String(1 - 0.05 * t), translate: `0 ${2 * t}px` };
  };
  return { frame, at, past, go, between, land, rise, drop, press };
}
