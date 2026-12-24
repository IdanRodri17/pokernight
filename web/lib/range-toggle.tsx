"use client";

import { Segments } from "@/lib/segments";

export type Range = "all" | "year" | "month";

export const RANGES: { key: Range; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "year", label: "This year" },
  { key: "month", label: "This month" },
];

export function RangeToggle({
  range,
  onChange,
}: {
  range: Range;
  onChange: (range: Range) => void;
}) {
  return <Segments label="Period" options={RANGES} value={range} onChange={onChange} />;
}
