import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Felt } from "../components/Felt";
import { Caption } from "../components/Caption";
import { EMERALD, GOLD, MUTED, RED, WHITE } from "../theme";

const ROWS = [
  { rank: 1, name: "Idan", net: 540, badge: "🔥 5W", leader: true },
  { rank: 2, name: "Moshe", net: 120, badge: "", leader: false },
  { rank: 3, name: "Dana", net: -90, badge: "🥶 3L", leader: false },
  { rank: 4, name: "Avi", net: -210, badge: "", leader: false },
];

export const Progress: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Felt>
      <div style={{ position: "absolute", top: 220, left: 0, right: 0, textAlign: "center", fontSize: 48, fontWeight: 800, color: GOLD }}>
        Leaderboard
      </div>

      <div style={{ position: "absolute", top: 360, left: 80, right: 80, display: "flex", flexDirection: "column", gap: 24 }}>
        {ROWS.map((r, i) => {
          const o = interpolate(frame, [10 + i * 12, 26 + i * 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const x = interpolate(frame, [10 + i * 12, 26 + i * 12], [60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div
              key={r.name}
              style={{
                opacity: o,
                transform: `translateX(${x}px)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: 22,
                padding: "26px 32px",
                background: r.leader
                  ? "linear-gradient(180deg, rgba(212,160,42,0.18), rgba(212,160,42,0.04))"
                  : "rgba(0,0,0,0.22)",
                boxShadow: r.leader ? "0 0 0 2px rgba(212,160,42,0.55) inset, 0 0 26px rgba(212,160,42,0.18)" : "none",
                border: r.leader ? "none" : "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <span style={{ fontSize: 38, color: MUTED, width: 40 }}>{r.rank}</span>
                <span style={{ fontSize: 46, fontWeight: 700, color: r.leader ? "#fde68a" : WHITE }}>{r.name}</span>
                {r.leader ? <span style={{ fontSize: 40 }}>🏆</span> : null}
                {r.badge ? <span style={{ fontSize: 30, color: MUTED }}>{r.badge}</span> : null}
              </div>
              <span style={{ fontSize: 46, fontWeight: 800, color: r.net >= 0 ? EMERALD : RED }}>
                {r.net > 0 ? "+" : ""}₪{r.net}
              </span>
            </div>
          );
        })}
      </div>

      <Caption text="Leaderboards, streaks, head-to-head." delay={150} />
    </Felt>
  );
};
