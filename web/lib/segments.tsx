"use client";

/** A few choices side by side, one of them on. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string; // for screen readers
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-black/25 p-1">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === value}
          onClick={() => onChange(option.key)}
          className={`min-h-10 flex-1 rounded-full px-2 text-sm font-medium whitespace-nowrap transition ${
            option.key === value ? "bg-lifted text-ivory" : "text-muted hover:text-ivory"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
