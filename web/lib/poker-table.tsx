import Link from "next/link";

import { WIDTH, tableShape } from "@/lib/seats";

export type TableSeat = {
  key: string;
  chip: React.ReactNode;
  /** Under the chip: a name, and maybe an amount. */
  label: React.ReactNode;
  /** What tapping it does, for screen readers; without it the seat can't be tapped. */
  action?: string;
  href?: string;
  onClick?: () => void;
};

/** Fits a chip to the table, whatever the size of the screen. */
export const SEAT_CHIP = "13.4cqw";

/** For those who don't fit around the table: "+3". */
export function CrowdChip({ count }: { count: number }) {
  return (
    <span
      className="grid place-items-center rounded-full bg-black/40 text-[4.4cqw] font-semibold"
      style={{ width: SEAT_CHIP, height: SEAT_CHIP }}
    >
      +{count}
    </span>
  );
}

const SEAT =
  "absolute flex w-[27.8%] -translate-x-1/2 -translate-y-[6.7cqw] flex-col items-center gap-[0.8cqw] rounded-2xl";

/** The table seen from above. The first seat is mine, at the bottom. */
export function PokerTable({
  felt,
  seats,
  children,
}: {
  felt: string;
  seats: TableSeat[];
  /** In the middle of the table. */
  children?: React.ReactNode;
}) {
  const { height, rail, seats: places } = tableShape(seats.length);
  const percent = (part: number, whole: number) => `${(100 * part) / whole}%`;
  const inset = (by: number) => ({
    x: rail.x + by,
    y: rail.y + by,
    width: rail.width - 2 * by,
    height: rail.height - 2 * by,
    rx: rail.radius - by,
  });

  return (
    <div
      className="@container relative mx-auto w-full max-w-md lg:max-w-[min(34rem,calc((100dvh-6rem)*var(--shape)))]"
      style={{ aspectRatio: "var(--shape)", "--shape": WIDTH / height } as React.CSSProperties}
    >
      <svg viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden className="absolute inset-0 size-full">
        <rect {...inset(0)} fill="#2a1a10" stroke="#6b4526" strokeWidth="2" />
        <rect {...inset(14)} fill={felt} />
        <rect {...inset(38)} fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="2" />
      </svg>
      <div
        className="absolute flex w-[42%] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center"
        style={{ left: "50%", top: percent(rail.y + rail.height / 2, height) }}
      >
        {children}
      </div>
      <ul>
        {seats.map((seat, i) => {
          const position = {
            left: percent(places[i].x, WIDTH),
            top: percent(places[i].y, height),
          };
          const content = (
            <>
              {seat.chip}
              <span className="flex max-w-full flex-wrap justify-center gap-x-1 text-[max(12px,3.5cqw)] leading-tight font-semibold text-shadow-[0_1px_3px_#000a]">
                {seat.label}
              </span>
            </>
          );
          return (
            <li key={seat.key}>
              {seat.href ? (
                <Link href={seat.href} className={SEAT} style={position}>
                  {content}
                  <span className="sr-only">{seat.action}</span>
                </Link>
              ) : seat.onClick ? (
                <button type="button" onClick={seat.onClick} className={SEAT} style={position}>
                  {content}
                  <span className="sr-only">{seat.action}</span>
                </button>
              ) : (
                <span className={SEAT} style={position}>
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A large amount in the middle of the table. Long ones are set smaller, to fit. */
export function TableAmount({ children, caption }: { children: string; caption: string }) {
  const size = children.length <= 5 ? 12 : children.length <= 7 ? 9.5 : 7.5;
  return (
    <>
      <strong
        key={children} // so a new amount lands with a little bounce
        className="animate-land leading-none font-bold tracking-tight"
        style={{ fontSize: `${size}cqw` }}
      >
        {children}
      </strong>
      <span className="mt-[1.4cqw] text-[max(13px,3.9cqw)] text-ivory/85">{caption}</span>
    </>
  );
}
