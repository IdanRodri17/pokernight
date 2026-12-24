// Days without a time ("2026-12-24"), written in English like the rest of the app.

const parse = (day: string) => new Date(`${day.slice(0, 10)}T00:00:00Z`);

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(parse(day));

const inYear = (day: string, now: Date) => parse(day).getUTCFullYear() === now.getFullYear();

/** "December 24", or "December 24, 2025" in another year. */
export function dayName(day: string, now = new Date()): string {
  return format(day, {
    month: "long",
    day: "numeric",
    year: inYear(day, now) ? undefined : "numeric",
  });
}

/** "Thu, Dec 24" for lists; in another year "Dec 24, 2025". */
export function shortDay(day: string, now = new Date()): string {
  return inYear(day, now)
    ? format(day, { weekday: "short", month: "short", day: "numeric" })
    : format(day, { month: "short", day: "numeric", year: "numeric" });
}

/** "Thursday, December 24". */
export const weekday = (day: string) =>
  format(day, { weekday: "long", month: "long", day: "numeric" });

/** "2 h 34 min" since a moment, or null if that was not today's game any more. */
export function playedFor(since: string, now = new Date()): string | null {
  const minutes = Math.floor((now.getTime() - new Date(since).getTime()) / 60_000);
  if (minutes < 1 || minutes >= 24 * 60) return null;
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
