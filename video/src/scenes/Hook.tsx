import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Felt } from "../components/Felt";
import { GOLD, WHITE } from "../theme";

const Bubble: React.FC<{ side: "left" | "right"; o: number; children: React.ReactNode }> = ({
  side,
  o,
  children,
}) => (
  <div
    style={{
      display: "flex",
      justifyContent: side === "left" ? "flex-start" : "flex-end",
      marginBottom: 28,
      opacity: o,
    }}
  >
    <div
      style={{
        maxWidth: 640,
        background: side === "left" ? "#1f2937" : "#065f46",
        color: "#e5e7eb",
        fontSize: 42,
        padding: "24px 32px",
        borderRadius: 30,
        borderBottomLeftRadius: side === "left" ? 8 : 30,
        borderBottomRightRadius: side === "right" ? 8 : 30,
      }}
    >
      {children}
    </div>
  </div>
);

export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const b1 = interpolate(frame, [6, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b2 = interpolate(frame, [20, 32], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bubblesOut = interpolate(frame, [50, 64], [1, 0.12], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const mark = spring({ frame: frame - 50, fps, config: { damping: 13 } });
  const tag = interpolate(frame, [74, 90], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <Felt>
      <div style={{ position: "absolute", top: 240, left: 80, right: 80, opacity: bubblesOut }}>
        <Bubble side="left" o={b1}>
          Does my flush beat his straight?!
        </Bubble>
        <Bubble side="right" o={b2}>
          No way — I had it!
        </Bubble>
      </div>
      <div
        style={{
          position: "absolute",
          top: "44%",
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: mark,
          transform: `scale(${0.6 + mark * 0.4})`,
        }}
      >
        <div style={{ fontSize: 104, fontWeight: 900, color: GOLD, letterSpacing: -2 }}>
          ♠ PokerNight
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: "56%",
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 54,
          color: WHITE,
          opacity: tag,
        }}
      >
        Settle it in seconds.
      </div>
    </Felt>
  );
};
