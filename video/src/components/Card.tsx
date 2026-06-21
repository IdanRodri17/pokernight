import React from "react";
import { RED } from "../theme";

const SUITS: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

// A playing card matching the app's PlayingCard (white, corner rank, big suit).
export const Card: React.FC<{ code: string; w?: number; style?: React.CSSProperties }> = ({
  code,
  w = 120,
  style,
}) => {
  const rank = code.slice(0, -1);
  const suit = code.slice(-1).toUpperCase();
  const red = suit === "H" || suit === "D";
  const color = red ? RED : "#171717";
  const h = w * 1.4;
  return (
    <div
      style={{
        width: w,
        height: h,
        background: "#fbfbf7",
        borderRadius: w * 0.12,
        boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
        position: "relative",
        flexShrink: 0,
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: w * 0.07,
          left: w * 0.11,
          fontSize: w * 0.3,
          fontWeight: 800,
          color,
          lineHeight: 1,
        }}
      >
        {rank}
      </div>
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -46%)",
          fontSize: w * 0.62,
          color,
        }}
      >
        {SUITS[suit] ?? "?"}
      </div>
    </div>
  );
};
