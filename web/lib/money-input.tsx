import { currencySymbol } from "@/lib/money";

/** An amount of money, with the currency in front of it. */
export function MoneyInput({
  currency,
  className = "text-base",
  ...input
}: { currency: string } & React.ComponentProps<"input">) {
  return (
    <span
      className={`flex items-baseline gap-1.5 rounded-2xl bg-black/30 px-4 py-3 ring-1 ring-white/15 ring-inset focus-within:ring-2 focus-within:ring-ivory ${className}`}
    >
      <span className="text-muted">{currencySymbol(currency).trim()}</span>
      <input
        inputMode="decimal"
        autoComplete="off"
        className="w-full min-w-0 bg-transparent outline-none placeholder:text-faint"
        {...input}
      />
    </span>
  );
}
