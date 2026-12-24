/** 16px, because the iPhone zooms in on anything smaller. */
export const INPUT =
  "w-full min-w-0 rounded-2xl bg-black/30 px-4 py-3 text-base ring-1 ring-white/15 ring-inset outline-none placeholder:text-faint focus:ring-2 focus:ring-ivory";

/** A label above whatever is filled in below it. */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-faint">{hint}</span>}
    </label>
  );
}
