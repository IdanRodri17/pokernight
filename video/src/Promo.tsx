import { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, cancelRender, useDelayRender } from "remotion";

import { OVERLAP } from "./motion";
import { Clock } from "./scenes/Clock";
import { Close } from "./scenes/Close";
import { Hook } from "./scenes/Hook";
import { Join } from "./scenes/Join";
import { Night } from "./scenes/Night";
import { SettleUp } from "./scenes/SettleUp";
import { Winner } from "./scenes/Winner";
import { Year } from "./scenes/Year";

export type Cut = { scene: React.FC; duration: number }[];

/** One evening from the first chip to the year in review: 60 seconds. */
export const FULL: Cut = [
  { scene: Hook, duration: 150 },
  { scene: Join, duration: 210 },
  { scene: Night, duration: 225 },
  { scene: Winner, duration: 255 },
  { scene: Clock, duration: 225 },
  { scene: SettleUp, duration: 375 },
  { scene: Year, duration: 225 },
  { scene: Close, duration: 135 },
];

/** What people talk about, in 30 seconds. */
export const SHORT: Cut = [
  { scene: Hook, duration: 125 },
  { scene: Join, duration: 130 },
  { scene: Winner, duration: 180 },
  { scene: SettleUp, duration: 265 },
  { scene: Year, duration: 120 },
  { scene: Close, duration: 80 },
];

export const lengthOf = (cut: Cut) => cut.reduce((sum, { duration }) => sum + duration, 0);

/** No frame is drawn before the font is there, also for the shekel sign and Hebrew names. */
function useRubik() {
  const { delayRender, continueRender } = useDelayRender();
  const [waiting] = useState(() => delayRender("Loading Rubik"));
  useEffect(() => {
    Promise.all(
      ["400", "700"].map((weight) =>
        document.fonts.load(`${weight} 20px "Rubik Variable"`, "Aa₪ד"),
      ),
    )
      .then(() => continueRender(waiting))
      .catch(cancelRender);
  }, [continueRender, waiting]);
}

/** Each scene stays a moment longer, while the next one slides over it. */
export function Promo({ cut }: { cut: "full" | "short" }) {
  useRubik();
  const scenes = cut === "full" ? FULL : SHORT;
  return (
    <AbsoluteFill className="bg-room">
      {scenes.map(({ scene: Scene, duration }, i) => (
        <Sequence
          key={i}
          name={Scene.name}
          from={lengthOf(scenes.slice(0, i))}
          durationInFrames={duration + OVERLAP}
        >
          <Scene />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
