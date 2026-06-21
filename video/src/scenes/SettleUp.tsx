import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Felt } from "../components/Felt";
import { Caption } from "../components/Caption";
import { GOLD, GOLD_SOFT, MUTED, WHITE } from "../theme";

const Pill: React.FC<{ name: string; gold?: boolean }> = ({ name, gold }) => (
  <div
    style={{
      fontSize: 40,
      fontWeight: 700,
      padding: "16px 28px",
      borderRadius: 999,
      color: gold ? "#3d2906" : WHITE,
      background: gold ? GOLD : "rgba(255,255,255,0.08)",
      border: gold ? "none" : "1px solid rgba(255,255,255,0.12)",
    }}
  >
    {name}
  </div>
);

const PaymentRow: React.FC<{ from: string; amount: number; o: number }> = ({ from, amount, o }) => (
  <div
    style={{
      opacity: o,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 24,
    }}
  >
    <Pill name={from} />
    <span style={{ fontSize: 48, color: GOLD_SOFT }}>→</span>
    <Pill name="Idan" gold />
    <span style={{ fontSize: 46, fontWeight: 800, color: WHITE, marginLeft: 12 }}>₪{amount}</span>
  </div>
);

export const SettleUp: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames: d } = useVideoConfig();
  const r1 = interpolate(frame, [30, 44], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const r2 = interpolate(frame, [50, 64], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stamp = spring({ frame: frame - Math.round(d * 0.45), fps, config: { damping: 11 } });

  return (
    <Felt>
      <div style={{ position: "absolute", top: 220, left: 0, right: 0, textAlign: "center", fontSize: 48, fontWeight: 800, color: GOLD }}>
        Settle up
      </div>

      <div style={{ position: "absolute", top: 330, left: 0, right: 0, textAlign: "center", fontSize: 36, color: MUTED }}>
        6 tangled IOUs <span style={{ color: GOLD_SOFT }}>→ just 2 payments</span>
      </div>

      <div style={{ position: "absolute", top: 560, left: 0, right: 0, display: "flex", flexDirection: "column", gap: 56 }}>
        <PaymentRow from="Moshe" amount={50} o={r1} />
        <PaymentRow from="Dana" amount={110} o={r2} />
      </div>

      <div
        style={{
          position: "absolute",
          top: 900,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 56,
          fontWeight: 800,
          color: "#34d399",
          transform: `scale(${0.6 + stamp * 0.4})`,
          opacity: stamp,
        }}
      >
        ✓ Settled
      </div>

      <Caption text="Who pays who — in the fewest payments." />
    </Felt>
  );
};
