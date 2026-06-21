import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Felt } from "../components/Felt";
import { Card } from "../components/Card";
import { Caption } from "../components/Caption";
import { FELT, FOIL, FOIL_SHEEN, GOLD_INK } from "../theme";

const MiniHandCard: React.FC = () => (
  <div
    style={{
      width: 560,
      borderRadius: 30,
      padding: 26,
      background: FELT,
      border: "5px solid #3a2a12",
      boxShadow: "0 18px 44px rgba(0,0,0,0.55)",
    }}
  >
    <div
      style={{
        position: "relative",
        overflow: "hidden",
        borderRadius: 18,
        padding: "16px 0",
        textAlign: "center",
        background: FOIL,
        marginBottom: 22,
      }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "50%", background: FOIL_SHEEN }} />
      <div style={{ position: "relative", fontSize: 36, fontWeight: 900, color: GOLD_INK }}>★ Idan wins</div>
    </div>
    <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
      {["AH", "KH", "QH"].map((c, i) => (
        <Card key={i} code={c} w={130} />
      ))}
    </div>
  </div>
);

export const Share: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 13 } });
  const ty = interpolate(frame, [44, 80], [0, 540], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const scale = interpolate(frame, [44, 80], [1, 0.6], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bubble = interpolate(frame, [60, 80], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <Felt>
      {/* chat bubble it lands in */}
      <div
        style={{
          position: "absolute",
          top: 1180,
          left: 90,
          right: 200,
          opacity: bubble,
          background: "#065f46",
          borderRadius: 30,
          borderBottomLeftRadius: 8,
          padding: "26px 32px",
          fontSize: 40,
          color: "#d1fae5",
        }}
      >
        Check this flush 🔥
      </div>

      <div
        style={{
          position: "absolute",
          top: 360,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          transform: `translateY(${ty}px) scale(${scale * (0.7 + pop * 0.3)})`,
          opacity: pop,
        }}
      >
        <MiniHandCard />
      </div>

      <Caption text="Save your best hands. Share the brag." delay={150} />
    </Felt>
  );
};
