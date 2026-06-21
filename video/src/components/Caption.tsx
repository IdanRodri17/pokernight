import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { MUTED, WHITE } from "../theme";

// Bottom-anchored caption that fades+rises in. Each scene starts at frame 0.
export const Caption: React.FC<{ text: string; sub?: string; delay?: number }> = ({
  text,
  sub,
  delay = 0,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [delay, delay + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [delay, delay + 12], [24, 0], {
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
