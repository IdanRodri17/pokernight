/** Today where the player is, as `YYYY-MM-DD`. (`toISOString` alone gives the date in
 *  London, which during an evening game in America is already tomorrow.) */
export function today(now = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
