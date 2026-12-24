import { describe, expect, it } from "vitest";

import { MAX_SEATS, WIDTH, fitIn, seatsAround, tableShape } from "@/lib/seats";

const sizes = Array.from({ length: MAX_SEATS }, (_, i) => i + 1);

describe("tableShape", () => {
  it.each(sizes)("seats %i players inside the drawing without overlap", (players) => {
    const { height, rail, seats } = tableShape(players);
    expect(seats).toHaveLength(players);

    // Whoever holds the phone sits at the bottom, in the middle.
    expect(seats[0].x).toBeCloseTo(WIDTH / 2);
    expect(seats[0].y).toBeCloseTo(rail.y + rail.height + 13);

    for (const [i, a] of seats.entries()) {
      expect(a.x).toBeGreaterThan(50);
      expect(a.x).toBeLessThan(WIDTH - 50);
      expect(a.y).toBeGreaterThan(24);
      expect(a.y).toBeLessThan(height - 40);
      for (const b of seats.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(80);
      }
    }
  });

  it("goes round clockwise, the same on both sides", () => {
    const { seats } = tableShape(6);
    expect(seats[1].x).toBeLessThan(WIDTH / 2); // seen from above, left comes first
    for (const i of [1, 2]) {
      expect(seats[i].x + seats[6 - i].x).toBeCloseTo(WIDTH);
      expect(seats[i].y).toBeCloseTo(seats[6 - i].y);
    }
  });

  it("only grows when it has to", () => {
    expect(tableShape(2).height).toBe(tableShape(7).height);
    expect(tableShape(10).height).toBeGreaterThan(tableShape(8).height);
  });
});

describe("seatsAround", () => {
  it("works for a table lying on its side", () => {
    const oval = { x: 24, y: 27, width: 280, height: 66, radius: 33 };
    const seats = seatsAround(4, oval);
    expect(seats[0]).toEqual({ x: 164, y: 93 });
    expect(seats[1].x).toBeCloseTo(24); // the left end
    expect(seats[2].x).toBeCloseTo(164); // across the table
    expect(seats[2].y).toBeCloseTo(27);
    expect(seats[3].x).toBeCloseTo(304);
  });
});

describe("fitIn", () => {
  it("gives everybody a chair while there are enough", () => {
    expect(fitIn(["Dana", "Omer"], 2)).toEqual({ seated: ["Dana", "Omer"], standing: 0 });
  });

  it("needs one chair to say how many stand", () => {
    expect(fitIn(["Dana", "Omer", "Noa"], 2)).toEqual({ seated: ["Dana"], standing: 2 });
  });
});
