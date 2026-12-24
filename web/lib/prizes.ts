/** How the pot is usually split, in percent, by the number of places that get something. */
export const SPLITS: Record<number, number[]> = {
  1: [100],
  2: [65, 35],
  3: [50, 30, 20],
  4: [40, 30, 20, 10],
};

/** About a third of the players win something. */
export const usualPlaces = (players: number) =>
  Math.min(4, Math.max(1, Math.round(players / 3)));

/** What every place gets, in minor units. It adds up to the pot: what is left over from
 *  rounding goes to first place. Nobody has change at a poker table, so a whole pot is
 *  split into whole amounts. */
export function prizes(pot: number, percents: number[]): number[] {
  const unit = pot % 100 === 0 ? 100 : 1;
  const amounts = percents.map((percent) => Math.round((pot * percent) / 100 / unit) * unit);
  amounts[0] += pot - amounts.reduce((sum, amount) => sum + amount, 0);
  return amounts;
}

const ORDINALS = new Intl.PluralRules("en", { type: "ordinal" });
const SUFFIXES: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "st", two: "nd", few: "rd" };

/** 1 -> "1st" */
export const ordinal = (n: number) => `${n}${SUFFIXES[ORDINALS.select(n)] ?? "th"}`;
