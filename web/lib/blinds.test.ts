import { describe, expect, test } from "vitest";

import {
  STACKS,
  aBreak,
  blinds,
  duration,
  levelNumber,
  nextLevel,
  suggestBlinds,
  totalMinutes,
} from "./blinds";

describe("suggestBlinds", () => {
  test("eight friends, 5,000 chips and three hours", () => {
    const { levels, minutes } = suggestBlinds({ players: 8, stack: 5000, hours: 3 });
    const playing = levels.filter((level) => !level.is_break);
    expect(blinds(playing[0])).toBe("25 / 50");
    expect(playing.map((level) => level.small_blind)).toEqual([
      25, 50, 75, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000,
    ]);
    expect(playing[0].duration_min).toBe(12);
    expect(duration(minutes)).toBe("2 h 44 min");
    // A break after every hour of play.
    expect(levels.flatMap((level, i) => (level.is_break ? [i] : []))).toEqual([5, 11]);
  });

  test("whatever you ask for, it goes up, takes about that long and has levels to spare", () => {
    for (let players = 2; players <= 30; players++) {
      for (const stack of STACKS) {
        for (const hours of [1, 2, 3, 4, 5]) {
          const { levels, minutes } = suggestBlinds({ players, stack, hours });
          const playing = levels.filter((level) => !level.is_break);
          const evening = `${players} players, ${stack} chips, ${hours} h`;
          // A hundred big blinds each, except when there is no time for that.
          if (hours > 1) expect(playing[0].big_blind, evening).toBe(stack / 100);
          for (let i = 1; i < playing.length; i++) {
            expect(playing[i].small_blind, evening).toBeGreaterThan(playing[i - 1].small_blind);
          }
          expect(Math.abs(minutes - 60 * hours), evening).toBeLessThanOrEqual(30);
          expect(totalMinutes(levels), evening).toBeGreaterThan(minutes);
          expect(levels.at(-1)!.is_break, evening).toBe(false);
          expect(levels.length, evening).toBeLessThanOrEqual(60); // the most the API saves
        }
      }
    }
  });
});

test("a new level goes on where the last one stopped", () => {
  const { levels } = suggestBlinds({ players: 8, stack: 5000, hours: 3 });
  const usual = [{ ...levels[0], ante: 5 }, aBreak()];
  expect(nextLevel(usual)).toMatchObject({ small_blind: 50, big_blind: 100, ante: 5 });
  expect(nextLevel([]).small_blind).toBe(25);
  expect(nextLevel([{ ...levels[0], small_blind: 200000 }]).small_blind).toBe(400000);
});

test("breaks have no number", () => {
  const { levels } = suggestBlinds({ players: 8, stack: 5000, hours: 3 });
  expect([0, 4, 5, 6].map((i) => levelNumber(levels, i))).toEqual([1, 5, 5, 6]);
});

test("durations read like you would say them", () => {
  expect([0, 45, 60, 95].map(duration)).toEqual(["0 min", "45 min", "1 h", "1 h 35 min"]);
});
