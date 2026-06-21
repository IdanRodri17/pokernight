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

type Scene = { component: React.FC; duration: number };

// Scene timings scale to their own length (see Caption + the AiWinner/SettleUp
// springs), so the same scenes power both cuts at any duration.
export const FULL_SCENES: Scene[] = [
  { component: Hook, duration: 120 },
  { component: AiWinner, duration: 300 },
  { component: TrackNight, duration: 300 },
  { component: SettleUp, duration: 300 },
  { component: Progress, duration: 300 },
  { component: Bankroll, duration: 240 },
  { component: Share, duration: 180 },
  { component: Close, duration: 120 },
];

// ≈30s teaser — the punchiest beats: hook, the AI winner, settle-up, leaderboard,
// bankroll, close.
export const SHORT_SCENES: Scene[] = [
  { component: Hook, duration: 90 },
  { component: AiWinner, duration: 230 },
  { component: SettleUp, duration: 160 },
  { component: Progress, duration: 160 },
  { component: Bankroll, duration: 160 },
  { component: Close, duration: 100 },
];

const total = (s: Scene[]) => s.reduce((n, x) => n + x.duration, 0);
export const FULL_DURATION = total(FULL_SCENES);
export const SHORT_DURATION = total(SHORT_SCENES);

const SceneSeries: React.FC<{ scenes: Scene[] }> = ({ scenes }) => (
  <Series>
    {scenes.map((s, i) => {
      const C = s.component;
      return (
        <Series.Sequence key={i} durationInFrames={s.duration}>
          <C />
        </Series.Sequence>
      );
    })}
  </Series>
);

export const Promo: React.FC = () => <SceneSeries scenes={FULL_SCENES} />;
export const PromoShort: React.FC = () => <SceneSeries scenes={SHORT_SCENES} />;
