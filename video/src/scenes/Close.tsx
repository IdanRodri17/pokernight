import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Felt } from "../components/Felt";
import { GOLD, GOLD_SOFT, WHITE } from "../theme";

export const Close: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const icon = spring({ frame, fps, config: { damping: 12 } });
  const text = interpolate(frame, [24, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <Felt>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        {/* App icon: felt tile, gold rail, spade */}
        <div
          style={{
            width: 280,
            height: 280,
            borderRadius: 56,
            background: "#0b3d2e",
            border: "8px solid",
            borderColor: GOLD,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${0.6 + icon * 0.4})`,
            opacity: icon,
            boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
          }}
        >
          <span style={{ fontSize: 180, color: WHITE, lineHeight: 1 }}>♠</span>
        </div>

        <div style={{ marginTop: 56, fontSize: 84, fontWeight: 900, color: GOLD, opacity: text }}>
          PokerNight
        </div>
        <div style={{ marginTop: 16, fontSize: 46, color: GOLD_SOFT, opacity: text }}>
          Your home game, settled.
        </div>
      </div>
    </Felt>
  );
};
