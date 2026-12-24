/** A few numbers side by side. */
export function Tiles({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-2 gap-3">{children}</dl>;
}

export function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-panel px-4 py-3.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
