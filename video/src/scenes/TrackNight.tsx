import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Felt } from "../components/Felt";
import { Caption } from "../components/Caption";
import { EMERALD, GOLD, MUTED, RED, WHITE } from "../theme";

const PLAYERS = [
  { name: "Idan", buyin: 200, cashout: 360 },
  { name: "Moshe", buyin: 200, cashout: 150 },
  { name: "Dana", buyin: 300, cashout: 190 },
];

export const TrackNight: React.FC = () => {
  const frame = useCurrentFrame();
  const count = (to: number, start: number) =>
    Math.round(
      interpolate(frame, [start, start + 40], [0, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    );

  return (
    <Felt>
      <div style={{ position: "absolute", top: 220, left: 0, right: 0, textAlign: "center", fontSize: 48, fontWeight: 800, color: GOLD }}>
        Tonight&apos;s table
      </div>

      <div style={{ position: "absolute", top: 360, left: 90, right: 90, display: "flex", flexDirection: "column", gap: 26 }}>
        {PLAYERS.map((p, i) => {
          const o = interpolate(frame, [i * 14, i * 14 + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const bi = count(p.buyin, 20 + i * 10);
          const co = count(p.cashout, 64 + i * 10);
          const net = co - bi;
          const netColor = net > 0 ? EMERALD : net < 0 ? RED : MUTED;
          return (
            <div
              key={p.name}
              style={{
                opacity: o,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "rgba(0,0,0,0.22)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 22,
                padding: "28px 34px",
              }}
            >
              <div style={{ fontSize: 46, fontWeight: 700, color: WHITE, width: 240 }}>{p.name}</div>
              <div style={{ fontSize: 34, color: MUTED, textAlign: "right" }}>
                <div>in ₪{bi}</div>
                <div>out ₪{co}</div>
              </div>
              <div style={{ fontSize: 52, fontWeight: 800, color: netColor, width: 220, textAlign: "right" }}>
                {net > 0 ? "+" : ""}₪{net}
              </div>
            </div>
          );
        })}
      </div>

      <Caption text="Track every chip in and out." delay={150} />
    </Felt>
  );
};
