// Everyone is a clay chip and every table has its own cloth. The colors come from the
// ids, so they are the same on every phone and nobody has to pick or store them.

export type ChipLook = { clay: string; spots: string };

const IVORY = "#fbf8ef";

/** White lettering is readable on every one of these. */
export const CHIPS: ChipLook[] = [
  { clay: "#2f6bf0", spots: IVORY }, // blue
  { clay: "#e5484d", spots: IVORY }, // red
  { clay: "#24905b", spots: IVORY }, // green
  { clay: "#8d56dd", spots: IVORY }, // purple
  { clay: "#dd6f17", spots: IVORY }, // orange
  { clay: "#22242b", spots: "#e9c45f" }, // black and gold
  { clay: "#d94b8d", spots: IVORY }, // pink
  { clay: "#128a9a", spots: IVORY }, // teal
];

/** `felt` is the same color a little darker, for the table drawn on top of it. */
export type Cloth = { background: string; felt: string };

const cloth = (light: string, dark: string, felt: string): Cloth => ({
  background: `radial-gradient(120% 130% at 50% 0%, ${light}, ${dark})`,
  felt,
});

export const CLOTHS: Cloth[] = [
  cloth("#17805f", "#0b4c39", "#0c5f47"), // pine
  cloth("#a52b50", "#651230", "#7c1a3b"), // wine
  cloth("#2c5fd4", "#15307f", "#1c419f"), // royal
  cloth("#7443b4", "#3b1d6b", "#532c86"), // plum
  cloth("#0f7787", "#083f4b", "#0a5461"), // teal
  cloth("#a9522a", "#5e2510", "#7b3819"), // copper
];

/** For pages that don't belong to a table. */
export const HOUSE_CLOTH = CLOTHS[0];

/** FNV-1a: a small hash that spreads similar texts well. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (const char of text) h = Math.imul(h ^ char.codePointAt(0)!, 0x01000193);
  return h >>> 0;
}

export const chipFor = (id: string): ChipLook => CHIPS[hash(id) % CHIPS.length];
export const clothFor = (id: string): Cloth => CLOTHS[hash(id) % CLOTHS.length];

/** Colors for the people at one table. Going by who joined first, each gets their own
 *  color, or the next free one if somebody already has it. */
export function chipLooks(ids: string[]): Map<string, ChipLook> {
  const looks = new Map<string, ChipLook>();
  let free = [...CHIPS];
  for (const id of ids) {
    let at = CHIPS.indexOf(chipFor(id));
    while (!free.includes(CHIPS[at])) at = (at + 1) % CHIPS.length;
    looks.set(id, CHIPS[at]);
    free = free.filter((look) => look !== CHIPS[at]);
    if (free.length === 0) free = [...CHIPS]; // a big table: start over
  }
  return looks;
}
