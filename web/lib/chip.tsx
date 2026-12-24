"use client";

import { createContext, useContext } from "react";

import { type ChipLook, chipFor, chipLooks } from "@/lib/palette";
import type { Person } from "@/lib/people";

const Looks = createContext<Map<string, ChipLook>>(new Map());

/** Gives the people at one table different colors. `ids` in the order they joined. */
export function ChipColors({ ids, children }: { ids: string[]; children: React.ReactNode }) {
  return <Looks value={chipLooks(ids)}>{children}</Looks>;
}

/** A player: a clay chip with their initial. Their name is always written next to it,
 *  so it is hidden from screen readers. Without an id (a guest on a photo) the color
 *  comes from the name. */
export function Chip({
  id,
  name,
  look,
  size = 40,
  className = "",
}: {
  id?: string | null;
  name: string;
  look?: ChipLook; // instead of their own
  size?: number | string;
  className?: string;
}) {
  const looks = useContext(Looks);
  const { clay, spots } = look ?? looks.get(id ?? "") ?? chipFor(id ?? name);
  const [initial = "?"] = name.trim();

  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-full shadow-[0_2px_4px_#0007] ${className}`}
    >
      <circle cx="50" cy="50" r="50" fill={clay} />
      <circle
        cx="50"
        cy="50"
        r="41.5"
        fill="none"
        stroke={spots}
        strokeWidth="15"
        pathLength="12"
        strokeDasharray="1"
        strokeDashoffset=".5"
      />
      <circle
        cx="50"
        cy="50"
        r="33"
        fill={clay}
        stroke="#fff"
        strokeOpacity=".45"
        strokeWidth="2"
      />
      <text
        x="50"
        y="50"
        dy=".35em"
        textAnchor="middle"
        fontSize="42"
        fontWeight="700"
        fill="#fff"
      >
        {initial.toLocaleUpperCase()}
      </text>
    </svg>
  );
}

/** A free place at the table. */
export function EmptySeat({ size = 40 }: { size?: number | string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden style={{ width: size, height: size }} className="shrink-0">
      <circle
        cx="50"
        cy="50"
        r="46"
        fill="#0003"
        stroke="currentColor"
        strokeOpacity=".75"
        strokeWidth="4"
        pathLength="24"
        strokeDasharray="1"
      />
      <path d="M50 32v36M32 50h36" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/** Overlapping chips for a few people, then "+3" for the rest. */
export function ChipRow({
  people,
  size = 28,
  max = 6,
}: {
  people: Person[];
  size?: number;
  max?: number;
}) {
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  const rest = people.length - shown.length;
  return (
    <span className="flex items-center">
      <span className="sr-only">{people.map((p) => p.display_name).join(", ")}</span>
      {shown.map((p, i) => (
        <span key={p.user_id} style={{ marginLeft: i ? -size * 0.28 : 0 }} className="flex">
          <Chip id={p.user_id} name={p.display_name} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span aria-hidden className="ml-1.5 text-sm font-medium">
          +{rest}
        </span>
      )}
    </span>
  );
}

/** The app's own chip: a night with a moon. */
export function Logo({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className={`shrink-0 ${className}`}>
      <circle cx="50" cy="50" r="50" fill="#f6f3ea" />
      <circle
        cx="50"
        cy="50"
        r="41.5"
        fill="none"
        stroke="#e5484d"
        strokeWidth="17"
        pathLength="12"
        strokeDasharray="1"
        strokeDashoffset=".5"
      />
      <circle cx="50" cy="50" r="33" fill="#191a1f" />
      <path d="M61 31a22 22 0 1 0 9 29a18 18 0 0 1-9-29z" fill="#f6f3ea" />
    </svg>
  );
}
