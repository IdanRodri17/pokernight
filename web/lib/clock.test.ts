import { describe, expect, test } from "vitest";

import type { Level } from "./blinds";
import {
  backOnClock,
  changeLevels,
  countdown,
  nextOnClock,
  pauseClock,
  readClock,
  resumeClock,
  startClock,
  untilBreak,
} from "./clock";

const MINUTE = 60_000;
const level = (small: number, duration_min = 10): Level => ({
  is_break: small === 0,
  small_blind: small,
  big_blind: 2 * small,
  ante: 0,
  duration_min,
});
// 10 minutes, 10 minutes, a break of 5, 10 minutes
const LEVELS = [level(25), level(50), level(0, 5), level(75)];
const EIGHT = Date.UTC(2026, 11, 24, 20);
const at = (minutes: number) => EIGHT + minutes * MINUTE;
const running = startClock(LEVELS, EIGHT);

describe("a running clock", () => {
  test("goes from level to level", () => {
    expect(readClock(running, at(0))).toEqual({ index: 0, left: 10 * MINUTE });
    expect(readClock(running, at(9))).toEqual({ index: 0, left: MINUTE });
    expect(readClock(running, at(10))).toEqual({ index: 1, left: 10 * MINUTE });
    expect(readClock(running, at(22))).toEqual({ index: 2, left: 3 * MINUTE });
  });

  test("is right after the phone slept for half an hour", () => {
    expect(readClock(running, at(30))).toEqual({ index: 3, left: 5 * MINUTE });
  });

  test("stays on the last level when there are no more", () => {
    expect(readClock(running, at(500))).toEqual({ index: 3, left: 0 });
  });

  test("doesn't gain time when the phone's own clock is set back", () => {
    expect(readClock(running, at(-60))).toEqual({ index: 0, left: 10 * MINUTE });
  });
});

test("a pause stops the time, for as long as it takes", () => {
  const paused = pauseClock(running, at(12));
  expect(readClock(paused, at(90))).toEqual({ index: 1, left: 8 * MINUTE });
  const resumed = resumeClock(paused, at(90));
  expect(readClock(resumed, at(97))).toEqual({ index: 1, left: MINUTE });
});

describe("skipping", () => {
  test("starts the next level now, and the last one can't be skipped", () => {
    const skipped = nextOnClock(running, at(3));
    expect(readClock(skipped, at(4))).toEqual({ index: 1, left: 9 * MINUTE });
    expect(readClock(nextOnClock(running, at(27)), at(27)).index).toBe(3);
  });

  test("goes back to the start of a level, then to the one before", () => {
    const restarted = backOnClock(running, at(13));
    expect(readClock(restarted, at(13))).toEqual({ index: 1, left: 10 * MINUTE });
    expect(readClock(backOnClock(restarted, at(13)), at(13)).index).toBe(0);
    expect(readClock(backOnClock(running, at(0)), at(0)).index).toBe(0);
  });

  test("a paused clock stays paused", () => {
    const paused = pauseClock(running, at(3));
    expect(nextOnClock(paused, at(4)).since).toBeNull();
    expect(backOnClock(paused, at(4)).since).toBeNull();
  });
});

test("other blinds keep the time that is left, unless the level got shorter", () => {
  const longer = changeLevels(running, [level(25, 20), level(100, 20)], at(4));
  expect(readClock(longer, at(4))).toEqual({ index: 0, left: 6 * MINUTE });
  const shorter = changeLevels(running, [level(25, 5), level(100, 5)], at(4));
  expect(readClock(shorter, at(4))).toEqual({ index: 0, left: 5 * MINUTE });
  const fewer = changeLevels(running, [level(25)], at(27));
  expect(readClock(fewer, at(27)).index).toBe(0);
});

test("the next break", () => {
  expect(untilBreak(LEVELS, readClock(running, at(4)))).toBe(16 * MINUTE);
  expect(untilBreak(LEVELS, readClock(running, at(22)))).toBeNull(); // it is one
  expect(untilBreak(LEVELS, readClock(running, at(27)))).toBeNull();
});

test("the countdown shows zero only when the time is up", () => {
  expect([600_000, 61_000, 59_001, 400, 0].map(countdown)).toEqual([
    "10:00",
    "1:01",
    "1:00",
    "0:01",
    "0:00",
  ]);
});
