"use client";

import { useCallback, useState } from "react";
import { Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";

import { dayName, shortDay } from "@/lib/day";
import { formatMinor, netLabel } from "@/lib/money";

const HEIGHT = 200;
const TEXT = { fontSize: 12, fill: "var(--color-muted)" };

/** The running total, game by game. The list of results below it has the same numbers. */
export function BankrollGraph({
  series,
  currency,
}: {
  series: { date: string; cumulative_net: number }[];
  currency: string;
}) {
  // Recharts can measure itself, but sometimes gets stuck at a width of 0.
  const [width, setWidth] = useState(0);
  const measure = useCallback((box: HTMLDivElement | null) => {
    if (!box) return;
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  if (series.length < 2) return null; // one point is no line

  const points = series.map((p) => ({ day: Date.parse(p.date), date: p.date, net: p.cumulative_net }));
  const last = points[points.length - 1];
  const color = last.net < 0 ? "var(--color-down)" : "var(--color-up)";
  const dateOf = (day: number) => points.find((p) => p.day === day)?.date ?? "";

  return (
    <figure className="rounded-3xl bg-panel p-4">
      <figcaption className="mb-3 text-sm text-muted">Running total</figcaption>
      <div ref={measure} style={{ height: HEIGHT }}>
        {width > 0 && (
          <LineChart
            width={width}
            height={HEIGHT}
            data={points}
            margin={{ top: 8, right: 10, bottom: 0, left: 0 }}
          >
            <XAxis
              dataKey="day"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              ticks={[points[0].day, last.day]}
              interval={0}
              tick={({ x, y, payload, index }) => (
                <text x={x} y={y} dy={14} textAnchor={index === 0 ? "start" : "end"} {...TEXT}>
                  {shortDay(dateOf(payload.value))}
                </text>
              )}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(net: number) => formatMinor(net, currency)}
              tick={TEXT}
              tickCount={4}
              width="auto"
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine y={0} stroke="#ffffff40" />
            <Tooltip
              cursor={{ stroke: "#ffffff40" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point: (typeof points)[number] | undefined = payload?.[0]?.payload;
                return (
                  active &&
                  point && (
                    <p className="rounded-2xl bg-lifted px-3 py-2 text-sm shadow-lg">
                      <span className="block text-muted">{dayName(point.date)}</span>
                      <strong className="font-semibold">{netLabel(point.net, currency)}</strong>
                    </p>
                  )
                );
              }}
            />
            <Line
              dataKey="net"
              type="linear"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
              dot={({ index, cx, cy }) =>
                index === points.length - 1 ? (
                  <circle
                    key="last"
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={color}
                    stroke="var(--color-panel)"
                    strokeWidth={2}
                  />
                ) : (
                  <g key={index} />
                )
              }
              activeDot={{ r: 5, stroke: "var(--color-panel)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        )}
      </div>
    </figure>
  );
}
