import type { Level } from "@/lib/blinds";

/** A tournament clock. It holds moments instead of counting, so it is right again after the
 *  phone slept or the page was closed. All times are in milliseconds. */
export type Clock = {
  levels: Level[];
  /** Where it stood when somebody last touched it… */
  index: number;
  left: number;
  /** …and when that was, if it has been running since. */
  since: number | null;
};

const lengthOf = (level: Level) => level.duration_min * 60_000;

export const startClock = (levels: Level[], now: number): Clock => ({
  levels,
  index: 0,
  left: lengthOf(levels[0]),
  since: now,
});

/** Where the clock stands now. On the last level it stops at zero. */
export function readClock(
  { levels, index, left, since }: Clock,
  now: number,
): { index: number; left: number } {
  if (since === null) return { index, left };
  left -= Math.max(0, now - since);
  while (left <= 0 && index < levels.length - 1) {
    index += 1;
    left += lengthOf(levels[index]);
  }
  return { index, left: Math.max(left, 0) };
}

export const pauseClock = (clock: Clock, now: number): Clock => ({
  ...clock,
  ...readClock(clock, now),
  since: null,
});

export const resumeClock = (clock: Clock, now: number): Clock => ({ ...clock, since: now });

function goTo(clock: Clock, index: number, now: number): Clock {
  const to = Math.min(Math.max(index, 0), clock.levels.length - 1);
  return {
    ...clock,
    index: to,
    left: lengthOf(clock.levels[to]),
    since: clock.since === null ? null : now,
  };
}

export const nextOnClock = (clock: Clock, now: number): Clock =>
  goTo(clock, readClock(clock, now).index + 1, now);

/** To the start of this level or, if that was only seconds ago, to the one before. */
export function backOnClock(clock: Clock, now: number): Clock {
  const { index, left } = readClock(clock, now);
  const justBegan = lengthOf(clock.levels[index]) - left < 5000;
  return goTo(clock, justBegan ? index - 1 : index, now);
}

/** Other blinds from here on. The current level keeps the time it has left. */
export function changeLevels(clock: Clock, levels: Level[], now: number): Clock {
  const at = readClock(clock, now);
  const index = Math.min(at.index, levels.length - 1);
  return {
    levels,
    index,
    left: Math.min(at.left, lengthOf(levels[index])),
    since: clock.since === null ? null : now,
  };
}

/** How long until the next break, or null if there is none any more. */
export function untilBreak(levels: Level[], at: { index: number; left: number }): number | null {
  const next = levels.findIndex((level, i) => i > at.index && level.is_break);
  if (next < 0 || levels[at.index].is_break) return null;
  return at.left + levels.slice(at.index + 1, next).reduce((sum, l) => sum + lengthOf(l), 0);
}

/** 61_000 -> "1:01". Seconds that have begun still count, so it shows 0:00 when it is over. */
export function countdown(left: number): string {
  const seconds = Math.ceil(left / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
