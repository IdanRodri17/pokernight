const SYMBOLS: Record<string, string> = {
  ILS: "₪",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function currencySymbol(currency: string): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

/** Format integer minor units (agorot/cents) for display, e.g. 12345 -> "₪123.45". */
export function formatMinor(minor: number, currency: string): string {
  const sign = minor < 0 ? "-" : "";
  return `${sign}${currencySymbol(currency)}${(Math.abs(minor) / 100).toFixed(2)}`;
}

/** Parse a major-unit input (e.g. "50" or "50.50") into integer minor units. */
export function toMinor(input: string): number | null {
  const n = parseFloat(input);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Tailwind text colour for a signed money value: green up, red down, neutral flat. */
export function netClass(n: number): string {
  return n > 0 ? "text-emerald-300" : n < 0 ? "text-red-300" : "text-neutral-400";
}

/** Format a signed net with a leading "+" for wins (formatMinor already adds "-"). */
export function netLabel(n: number, currency: string): string {
  return `${n > 0 ? "+" : ""}${formatMinor(n, currency)}`;
}

/** Parse a signed major-unit input (e.g. "-50", "+100", "12.50") into integer
 *  minor units — for a net result, which can be a loss. Rejects malformed input
 *  (e.g. "-+50", "50abc") rather than coercing it. */
export function toSignedMinor(input: string): number | null {
  const trimmed = input.trim();
  if (!/^[+-]?\d+(\.\d+)?$/.test(trimmed)) return null;
  const magnitude = toMinor(trimmed.replace(/^[+-]/, ""));
  if (magnitude === null) return null;
  return trimmed.startsWith("-") ? -magnitude : magnitude;
}
