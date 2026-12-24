// Playing cards are codes everywhere: rank and suit, like "AS" or "10C".

export type Suit = "S" | "H" | "D" | "C";

export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

/** The suits as drawings in a 24 x 24 box. As letters, some phones turn them into emoji. */
export const SUITS: Record<Suit, { name: string; red: boolean; path: string }> = {
  S: {
    name: "spades",
    red: false,
    path: "M12 3s8 5.4 8 10.6c0 2.6-1.9 4.2-4 4.2-1.2 0-2.2-.5-2.9-1.4.1 1.8.7 3.2 1.9 4.1H9c1.2-.9 1.8-2.3 1.9-4.1-.7.9-1.7 1.4-2.9 1.4-2.1 0-4-1.6-4-4.2C4 8.4 12 3 12 3z",
  },
  H: {
    name: "hearts",
    red: true,
    path: "M12 21s-8-5.6-8-11.4c0-3.1 2.3-5.1 4.6-5.1 1.5 0 2.7.8 3.4 2 .7-1.2 1.9-2 3.4-2 2.3 0 4.6 2 4.6 5.1C20 15.4 12 21 12 21z",
  },
  D: {
    name: "diamonds",
    red: true,
    path: "M12 2.5 19 12l-7 9.5L5 12z",
  },
  C: {
    name: "clubs",
    red: false,
    path: "M12 3a4 4 0 0 1 3.5 6 4.1 4.1 0 1 1-2.4 7.2c.1 1.9.7 3.3 1.9 4.3H9c1.2-1 1.8-2.4 1.9-4.3A4.1 4.1 0 1 1 8.5 9 4 4 0 0 1 12 3z",
  },
};

const isSuit = (letter: string): letter is Suit => letter in SUITS;

/** "A of spades", for screen readers. */
export function cardName(code: string): string {
  const card = parseCard(code);
  return card ? `${card.rank} of ${SUITS[card.suit].name}` : "Unknown card";
}

/** Null for a code that is not a card. */
export function parseCard(code: string): { rank: string; suit: Suit } | null {
  const card = code.toUpperCase();
  const [rank, suit] = [card.slice(0, -1), card.slice(-1)];
  return RANKS.includes(rank) && isSuit(suit) ? { rank, suit } : null;
}
