import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Felt } from "../components/Felt";
import { Card } from "../components/Card";
import { Caption } from "../components/Caption";
import { FOIL, FOIL_SHEEN, GOLD_INK, GOLD_SOFT } from "../theme";

const BOARD = ["7H", "2H", "QS", "9H", "3C"];
const HAND = ["AH", "KH"];

const CardIn: React.FC<{ code: string; w: number; delay: number; frame: number }> = ({
  code,
  w,
  delay,
  frame,
}) => {
  const o = interpolate(frame, [delay, delay + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const y = interpolate(frame, [delay, delay + 10], [-46, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ opacity: o, transform: `translateY(${y}px)` }}>
      <Card code={code} w={w} />
    </div>
  );
};

export const AiWinner: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames: d } = useVideoConfig();
  const flash = interpolate(frame, [0, 8, 22], [0.85, 0.45, 0], { extrapolateRight: "clamp" });
  const banner = spring({ frame: frame - Math.round(d * 0.46), fps, config: { damping: 12 } });

  return (
    <Felt>
      <div style={{ position: "absolute", top: 300, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontSize: 30, letterSpacing: 6, color: "#6ee7b7", marginBottom: 24 }}>COMMUNITY</div>
        <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
          {BOARD.map((c, i) => (
            <CardIn key={i} code={c} w={118} delay={10 + i * 8} frame={frame} />
          ))}
        </div>
      </div>

      <div style={{ position: "absolute", top: 640, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontSize: 30, color: GOLD_SOFT, marginBottom: 18 }}>Your hand</div>
        <div style={{ display: "flex", gap: 18, justifyContent: "center" }}>
          {HAND.map((c, i) => (
            <CardIn key={i} code={c} w={150} delay={62 + i * 12} frame={frame} />
          ))}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 1040,
          left: 110,
          right: 110,
          transform: `scale(${0.7 + banner * 0.3})`,
          opacity: banner,
        }}
      >
        <div
          style={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 28,
            padding: "30px 0",
            textAlign: "center",
            background: FOIL,
            boxShadow: "0 14px 34px rgba(0,0,0,0.5)",
          }}
        >
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "50%", background: FOIL_SHEEN }} />
          <div style={{ position: "relative", fontSize: 66, fontWeight: 900, color: GOLD_INK }}>
            ★ Flush wins
          </div>
        </div>
      </div>

      <div style={{ position: "absolute", inset: 0, background: "#ffffff", opacity: flash, pointerEvents: "none" }} />
      <Caption text="Point your phone — it calls the winner." sub="No debates. No sign-up needed." />
    </Felt>
  );
};
