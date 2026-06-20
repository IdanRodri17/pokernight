// Felt & Foil design tokens — shared so the hand view and the logger render the
// identical table. The table is real felt under a polished rail; the winner
// moment is gold foil. Used as inline `style` backgrounds (complex gradients).
export const FOIL = "linear-gradient(120deg,#f3e2a6,#e9c75f 30%,#d4a02a 60%,#9a6b13)";
export const FOIL_SHEEN = "linear-gradient(180deg,rgba(255,255,255,0.5),transparent)";
export const FELT = "radial-gradient(120% 90% at 50% 18%,#15543e,#0c3b2e 45%,#06241b)";
export const RAIL = "linear-gradient(155deg,#caa258,#7e5a1d 45%,#3c2a0c)";
export const FELT_INSET = "inset 0 8px 30px rgba(0,0,0,0.5)";

// A subtle felt glow for hero blocks elsewhere in the app (group/bankroll/home
// headers) — ties them to the table without the full rail. Pair with a faint
// emerald border. Use as an inline `style` background.
export const FELT_SOFT =
  "radial-gradient(130% 130% at 50% 0%, rgba(20,84,62,0.45), rgba(10,10,10,0) 70%), #101312";

// Winner's seat: gold foil rail + soft halo (the others stay muted slate).
export const WINNER_SEAT = {
  background: "linear-gradient(180deg,rgba(212,160,42,0.14),rgba(212,160,42,0.03))",
  boxShadow: "0 0 0 1px rgba(212,160,42,0.5) inset, 0 0 20px rgba(212,160,42,0.12)",
};
