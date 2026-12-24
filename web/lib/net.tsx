import { netClass, netLabel } from "@/lib/money";

/** A result: green with a plus, or red with a minus. */
export function Net({ amount, currency }: { amount: number; currency: string }) {
  return (
    <span className={`font-semibold whitespace-nowrap tabular-nums ${netClass(amount)}`}>
      {netLabel(amount, currency)}
    </span>
  );
}

/** The one result a screen is about, as large as fits on a line. */
export function BigNet({
  amount,
  currency,
  className = netClass(amount),
}: {
  amount: number;
  currency: string;
  className?: string;
}) {
  const text = netLabel(amount, currency);
  return (
    <p
      className={`leading-none font-bold tracking-tight whitespace-nowrap ${className}`}
      style={{ fontSize: `min(56px, ${Math.floor(150 / text.length)}vw)` }}
    >
      {text}
    </p>
  );
}
