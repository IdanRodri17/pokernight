// Where people sit around a table seen from above. Everything is in units of a drawing
// 360 wide; the screen scales it.

export const WIDTH = 360;
export const MAX_SEATS = 10;

const RADIUS = 114; // of the table's round ends
const TOP = 46; // room above the table for the chip at the head
const BOTTOM = 66; // and below it for mine, with a name under it
const REACH = 13; // chips sit this far outside the edge
const SPACING = 100; // a chip with a name under it needs this much edge

/** Who gets a chair when there are only so many, and how many people stand around. */
export function fitIn<P>(people: P[], chairs: number): { seated: P[]; standing: number } {
  const seated = people.length > chairs ? people.slice(0, chairs - 1) : people;
  return { seated, standing: people.length - seated.length };
}

export type Point = { x: number; y: number };
export type Box = Point & { width: number; height: number; radius: number };

/** The big table: as long as it needs to be for everybody to fit. */
export function tableShape(players: number): { height: number; rail: Box; seats: Point[] } {
  const roundEnds = 2 * Math.PI * (RADIUS + REACH);
  const side = Math.max(54, (SPACING * players - roundEnds) / 2);
  const rail = {
    x: WIDTH / 2 - RADIUS,
    y: TOP,
    width: 2 * RADIUS,
    height: 2 * RADIUS + side,
    radius: RADIUS,
  };
  return {
    height: TOP + rail.height + BOTTOM,
    rail,
    seats: seatsAround(players, {
      x: rail.x - REACH,
      y: rail.y - REACH,
      width: rail.width + 2 * REACH,
      height: rail.height + 2 * REACH,
      radius: rail.radius + REACH,
    }),
  };
}

/** Evenly spaced places on the edge of a box with round corners. The first is at the
 *  bottom, in front of whoever holds the phone; the others follow clockwise. */
export function seatsAround(players: number, { x, y, width, height, radius }: Box): Point[] {
  const across = width - 2 * radius;
  const down = height - 2 * radius;
  const corner = (Math.PI / 2) * radius;

  const line = (length: number, from: Point, dx: number, dy: number) => ({
    length,
    at: (d: number) => ({ x: from.x + dx * d, y: from.y + dy * d }),
  });
  const arc = (centerX: number, centerY: number, quarter: number) => ({
    length: corner,
    at: (d: number) => {
      const angle = (quarter * Math.PI) / 2 + d / radius;
      return { x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) };
    },
  });

  const [left, right] = [x + radius, x + width - radius];
  const [upper, lower] = [y + radius, y + height - radius];
  const edge = [
    line(across / 2, { x: x + width / 2, y: y + height }, -1, 0),
    arc(left, lower, 1),
    line(down, { x, y: lower }, 0, -1),
    arc(left, upper, 2),
    line(across, { x: left, y }, 1, 0),
    arc(right, upper, 3),
    line(down, { x: x + width, y: upper }, 0, 1),
    arc(right, lower, 0),
    line(across / 2, { x: right, y: y + height }, -1, 0),
  ];
  const around = 2 * across + 2 * down + 4 * corner;

  return Array.from({ length: players }, (_, i) => {
    let rest = (around * i) / players;
    for (const part of edge) {
      if (rest <= part.length) return part.at(rest);
      rest -= part.length;
    }
    return edge[0].at(0); // all the way round
  });
}
