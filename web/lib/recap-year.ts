/** The year to look back at: in January that is the one that just ended. */
export function recapYear(now = new Date()): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

/** Around New Year people look back; then the app offers it by itself. */
export function isRecapSeason(now = new Date()): boolean {
  return now.getMonth() === 11 || now.getMonth() === 0;
}
