/** The date of a moment where the player is, as `YYYY-MM-DD`. (`toISOString` alone gives
 *  the date in London, which during an evening game in America is already tomorrow.) */
export function localDate(at: Date): string {
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export const today = () => localDate(new Date());
