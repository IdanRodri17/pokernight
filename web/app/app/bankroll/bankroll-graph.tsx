"use client";

import { useCallback, useState } from "react";
import {
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMinor } from "@/lib/money";

type Point = { date: string; cumulative_net: number };

// Compact tick labels without a Date object (avoids any timezone shift on
// "YYYY-MM-DD"): "2026-06-15" -> "6/15".
function shortDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${Number(m)}/${Number(d)}`;
}

const HEIGHT = 200;

export function BankrollGraph({
  series,
  currency,
}: {
  series: Point[];
  currency: string;
}) {
  // Measure our own width (a fixed-size LineChart is far more reliable than
  // Recharts' ResponsiveContainer, which can get stuck reporting width 0). A
  // callback ref measures the moment the node mounts — after layout, so the
  // width is correct on the first paint — and re-measures on resize.
  const [width, setWidth] = useState(0);
  const measureRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (series.length === 0) return null;

  // colour the curve by where the bankroll ends up
  const last = series[series.length - 1].cumulative_net;
  const stroke = last >= 0 ? "#6ee7b7" : "#fca5a5"; // emerald-300 / red-300

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3">
      <p className="mb-1 px-1 text-xs text-neutral-500">Cumulative profit</p>
      <div ref={measureRef} className="w-full" style={{ height: HEIGHT }}>
        {width > 0 && (
          <LineChart
            width={width}
            height={HEIGHT}
            data={series}
            margin={{ top: 8, right: 10, bottom: 0, left: -6 }}
          >
            <ReferenceLine y={0} stroke="#3f3f46" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={{ fontSize: 10, fill: "#737373" }}
              minTickGap={28}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v: number) => formatMinor(v, currency)}
              tick={{ fontSize: 10, fill: "#737373" }}
              width={64}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "#0a0a0a",
                border: "1px solid #262626",
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: "#a3a3a3" }}
              labelFormatter={(label) => shortDate(String(label))}
              formatter={(value) => [formatMinor(Number(value), currency), "Net"]}
            />
            <Line
              type="monotone"
              dataKey="cumulative_net"
              stroke={stroke}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        )}
      </div>
    </div>
  );
}
