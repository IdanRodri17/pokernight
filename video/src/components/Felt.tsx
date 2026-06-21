import React from "react";
import { AbsoluteFill } from "remotion";
import { FELT, FONT, WHITE } from "../theme";

// Full-screen felt background with a thin gold rail frame — the app's table look.
export const Felt: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  return (
    <AbsoluteFill style={{ background: "#3a2a12", fontFamily: FONT, color: WHITE }}>
      <AbsoluteFill
        style={{
          background: FELT,
          margin: 18,
          borderRadius: 48,
          boxShadow: "inset 0 14px 60px rgba(0,0,0,0.55)",
        }}
      />
      <AbsoluteFill style={{ padding: 80 }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
