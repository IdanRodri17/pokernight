import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Felt } from "../components/Felt";
import { Caption } from "../components/Caption";
import { EMERALD, GOLD, MUTED, WHITE } from "../theme";

const PATH = "M 0 300 L 120 282 L 240 300 L 360 224 L 480 242 L 600 150 L 720 92 L 800 58";
const LEN = 1300; // >= path length, for the draw-on animation

const Tile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={{ flex: 1, background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: "26px 0", textAlign: "center" }}>
    <div style={{ fontSize: 28, color: MUTED }}>{label}</div>
    <div style={{ fontSize: 52, fontWeight: 800, color: EMERALD, marginTop: 8 }}>{value}</div>
  </div>
);

export const Bankroll: React.FC = () => {
  const frame = useCurrentFrame();
  const offset = interpolate(frame, [10, 80], [LEN, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const count = (to: number, start: number) =>
    Math.round(interpolate(frame, [start, start + 40], [0, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  return (
    <Felt>
      <div style={{ position: "absolute", top: 220, left: 0, right: 0, textAlign: "center", fontSize: 48, fontWeight: 800, color: GOLD }}>
        Your bankroll
      </div>

      <div style={{ position: "absolute", top: 360, left: 80, right: 80 }}>
        <svg viewBox="0 0 800 360" style={{ width: "100%", height: 420 }}>
          <line x1="0" y1="300" x2="800" y2="300" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
          <path
            d={PATH}
            fill="none"
            stroke={EMERALD}
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={LEN}
            strokeDashoffset={offset}
          />
          {offset < 40 ? <circle cx="800" cy="58" r="12" fill={GOLD} /> : null}
        </svg>
      </div>

      <div style={{ position: "absolute", top: 880, left: 80, right: 80, display: "flex", gap: 22 }}>
        <Tile label="Win rate" value={`${count(58, 40)}%`} />
        <Tile label="Per hour" value={`+₪${count(45, 55)}`} />
        <Tile label="Lifetime" value={`+₪${count(1240, 70).toLocaleString()}`} />
      </div>

      <Caption text="Are you a winning player? Now you'll know." delay={150} />
    </Felt>
  );
};
