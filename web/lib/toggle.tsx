/** An on/off switch with its text, for a choice that is saved with the form. */
export function Toggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-3xl bg-panel px-4">
      <span className="font-medium">{children}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="relative h-8 w-13 shrink-0 cursor-pointer appearance-none rounded-full bg-black/40 ring-1 ring-white/15 transition ring-inset before:absolute before:top-1 before:left-1 before:size-6 before:rounded-full before:bg-muted before:transition-all checked:bg-ivory checked:before:left-6 checked:before:bg-room"
      />
    </label>
  );
}
