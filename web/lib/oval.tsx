import { Chip } from "@/lib/chip";
import type { Person } from "@/lib/people";
import { seatsAround } from "@/lib/seats";

const OVAL = { x: 20, y: 24, width: 260, height: 66, radius: 33 };
const DRAWING = { width: 300, height: 114 };

/** The table lying on its side, with everybody around it. */
export function Oval({ people }: { people: Person[] }) {
  const shown = people.length > 8 ? people.slice(0, 7) : people;
  const rest = people.length - shown.length;
  const seats = seatsAround(shown.length + (rest ? 1 : 0), OVAL);
  const position = (i: number) => ({
    left: `${(100 * seats[i].x) / DRAWING.width}%`,
    top: `${(100 * seats[i].y) / DRAWING.height}%`,
  });
  const seat = "absolute -translate-x-1/2 -translate-y-1/2";

  return (
    <div
      className="@container relative mx-auto max-w-md"
      style={{ aspectRatio: `${DRAWING.width} / ${DRAWING.height}` }}
    >
      <svg
        viewBox={`0 0 ${DRAWING.width} ${DRAWING.height}`}
        aria-hidden
        className="absolute inset-0 size-full"
      >
        <rect
          x={OVAL.x}
          y={OVAL.y}
          width={OVAL.width}
          height={OVAL.height}
          rx={OVAL.radius}
          fill="#00000026"
          stroke="#fff"
          strokeOpacity=".3"
          strokeWidth="2"
        />
      </svg>
      <span className="sr-only">With {people.map((p) => p.display_name).join(", ")}</span>
      {shown.map((p, i) => (
        <span key={p.user_id} className={`${seat} flex`} style={position(i)}>
          <Chip id={p.user_id} name={p.display_name} size="13.4cqw" />
        </span>
      ))}
      {rest > 0 && (
        <span
          aria-hidden
          className={`${seat} grid size-[13.4cqw] place-items-center rounded-full bg-black/45 text-sm font-semibold`}
          style={position(shown.length)}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}
