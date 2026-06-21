import React from "react";
import { Series } from "remotion";
import { Hook } from "./scenes/Hook";
import { AiWinner } from "./scenes/AiWinner";
import { TrackNight } from "./scenes/TrackNight";
import { SettleUp } from "./scenes/SettleUp";
import { Progress } from "./scenes/Progress";
import { Bankroll } from "./scenes/Bankroll";
import { Share } from "./scenes/Share";
import { Close } from "./scenes/Close";

// Each scene runs from its own frame 0 (Series resets the timeline per sequence).
export const SCENES: { component: React.FC; duration: number }[] = [
  { component: Hook, duration: 120 },
  { component: AiWinner, duration: 300 },
  { component: TrackNight, duration: 300 },
  { component: SettleUp, duration: 300 },
  { component: Progress, duration: 300 },
  { component: Bankroll, duration: 240 },
  { component: Share, duration: 180 },
  { component: Close, duration: 120 },
];

export const PROMO_DURATION = SCENES.reduce((n, s) => n + s.duration, 0);

export const Promo: React.FC = () => {
  return (
    <Series>
      {SCENES.map((s, i) => {
        const C = s.component;
        return (
          <Series.Sequence key={i} durationInFrames={s.duration}>
            <C />
          </Series.Sequence>
        );
      })}
    </Series>
  );
};
