const SYMBOLS: Record<string, string> = {
  ILS: "₪",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function currencySymbol(currency: string): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

/** Format integer minor units (agorot/cents) for display: "₪1,240", or "₪12.50" when
 *  it isn't a whole amount. */
export function formatMinor(minor: number, currency: string): string {
  const amount = Math.abs(minor) / 100;
  const digits = Number.isInteger(amount) ? 0 : 2;
  const written = amount.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${minor < 0 ? "−" : ""}${currencySymbol(currency)}${written}`;
}

/** Parse what somebody typed ("50", "50.50", "1,240") into integer minor units. Phones
 *  in many countries only offer a comma, so "12,50" is twelve and a half. */
export function toMinor(input: string): number | null {
  const text = input.trim();
  const plain = /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(text)
    ? text.replaceAll(",", "")
    : text.replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(plain)) return null;
  return Math.round(Number(plain) * 100);
}

/** Minor units as they go into an input: 12345 -> "123.45", 10000 -> "100". */
export function toInput(minor: number): string {
  return minor % 100 ? (minor / 100).toFixed(2) : String(minor / 100);
}

/** Tailwind text colour for a signed money value: green up, red down, neutral flat. */
export function netClass(n: number): string {
  return n > 0 ? "text-up" : n < 0 ? "text-down" : "text-muted";
}

/** Format a signed net with a leading "+" for wins (formatMinor already adds "−"). */
export function netLabel(n: number, currency: string): string {
  return `${n > 0 ? "+" : ""}${formatMinor(n, currency)}`;
}
