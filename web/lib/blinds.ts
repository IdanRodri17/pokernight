/** One level of a tournament, or a break. The blinds are in chips, not in money. */
export type Level = {
  is_break: boolean;
  small_blind: number;
  big_blind: number;
  ante: number;
  duration_min: number;
};

/** Small blinds you can put in with ordinary chips, each a good step up from the last. */
const STEPS = [
  5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 4000,
  5000, 6000, 8000, 10000, 15000, 20000, 30000, 40000, 50000, 60000, 80000, 100000,
];
const MINUTES = [5, 6, 8, 10, 12, 15, 18, 20, 25, 30, 40, 50, 60];
const BREAK_MINUTES = 10;

/** How many chips everybody can start with: a hundred big blinds of a step above. */
export const STACKS = [1000, 2000, 5000, 10000, 20000];

const play = (small: number, duration_min: number): Level => ({
  is_break: false,
  small_blind: small,
  big_blind: 2 * small,
  ante: 0,
  duration_min,
});

export const aBreak = (): Level => ({ ...play(0, BREAK_MINUTES), is_break: true });

/** The level to add below these. */
export function nextLevel(levels: Level[]): Level {
  const last = levels.findLast((level) => !level.is_break);
  if (!last) return play(25, 15);
  const small = STEPS.find((step) => step > last.small_blind) ?? 2 * last.small_blind;
  return { ...play(small, last.duration_min), ante: last.ante };
}

/**
 * Blinds for an evening of about `hours`. Once the big blind is a twentieth of all the
 * chips on the table, somebody is about to win: that is when the time should be up. A few
 * more levels follow, for a heads-up that won't end.
 */
export function suggestBlinds({
  players,
  stack,
  hours,
}: {
  players: number;
  stack: number;
  hours: number;
}): { levels: Level[]; minutes: number } {
  const start = STEPS.findIndex((step) => step >= stack / 200);
  const end = STEPS.findIndex((step) => 40 * step >= players * stack);

  // An hour of play, then a break.
  const between = (minutes: number) => Math.max(2, Math.round(60 / minutes));
  const total = (levels: number, minutes: number) =>
    levels * minutes + Math.floor((levels - 1) / between(minutes)) * BREAK_MINUTES;

  // With many chips and little time, start higher: nobody wants a level of three minutes.
  let first = start;
  while (total(end - first + 1, MINUTES[0]) > 70 * hours) first += 1;

  const off = (minutes: number) => Math.abs(total(end - first + 1, minutes) - 60 * hours);
  const minutes = MINUTES.reduce((best, m) => (off(m) < off(best) ? m : best));
  const levels = STEPS.slice(first, end + 4).flatMap((small, i) => [
    ...(i > 0 && i % between(minutes) === 0 ? [aBreak()] : []),
    play(small, minutes),
  ]);
  return { levels, minutes: total(end - first + 1, minutes) };
}

export const totalMinutes = (levels: Level[]) =>
  levels.reduce((sum, level) => sum + level.duration_min, 0);

/** The number people call a level by. Breaks don't count. */
export const levelNumber = (levels: Level[], index: number) =>
  levels.slice(0, index + 1).filter((level) => !level.is_break).length;

/** 25000 -> "25,000" */
export const chips = (n: number) => n.toLocaleString("en-US");

/** "100 / 200" */
export const blinds = ({ small_blind, big_blind }: Level) =>
  `${chips(small_blind)} / ${chips(big_blind)}`;

/** 95 -> "1 h 35 min" */
export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, (rest || !hours) && `${rest} min`].filter(Boolean).join(" ");
}
