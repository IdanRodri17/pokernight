import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { MUTED, WHITE } from "../theme";

// Bottom-anchored caption that fades+rises in. Each scene starts at frame 0.
// Default timing scales to the scene length, so the same scene works in the
// full (long) and short (≈30s) cuts without per-scene tuning.
export const Caption: React.FC<{ text: string; sub?: string; delay?: number }> = ({
  text,
  sub,
  delay,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const start = delay ?? Math.round(durationInFrames * 0.55);
  const opacity = interpolate(frame, [start, start + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [start, start + 12], [24, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        bottom: 160,
        left: 80,
        right: 80,
        textAlign: "center",
        opacity,
        transform: `translateY(${y}px)`,
      }}
    >
      <div style={{ fontSize: 60, fontWeight: 800, color: WHITE, lineHeight: 1.1 }}>{text}</div>
      {sub ? <div style={{ fontSize: 36, color: MUTED, marginTop: 16 }}>{sub}</div> : null}
    </div>
  );
};
