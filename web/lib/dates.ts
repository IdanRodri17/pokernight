/** A moment as a `datetime-local` input wants it, in the player's own time. */
export function localInput(at: Date): string {
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** The date of a moment where the player is, as `YYYY-MM-DD`. (`toISOString` alone gives
 *  the date in London, which during an evening game in America is already tomorrow.) */
export const localDate = (at: Date) => localInput(at).slice(0, 10);

export const today = () => localDate(new Date());

/** "Thursday, January 7 at 20:30": English like the app, the clock like their phone's. */
export function formatMoment(at: Date): string {
  const { hour12 } = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions();
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: hour12 ? "h12" : "h23",
  }).format(at);
}

/** How far off a game is: "In 6 days", "Tomorrow", "Tonight", or "Now" once it began. */
export function countdown(at: Date, now = new Date()): string {
  if (at <= now) return "Now";
  const days = (Date.parse(localDate(at)) - Date.parse(localDate(now))) / 86_400_000;
  if (days === 0) return at.getHours() >= 17 ? "Tonight" : "Today";
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}
