// The looks of a button, as classes so links can wear them too.

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full text-center transition disabled:opacity-50";

/** The dealer button: the one thing to do on this screen. Never two at once. */
export const PRIMARY = `${BASE} min-h-13 bg-ivory px-6 py-3 font-semibold text-room shadow-[0_2px_0_var(--color-ivory-edge)] not-disabled:hover:bg-white active:translate-y-0.5 active:shadow-none`;

export const SECONDARY = `${BASE} min-h-12 bg-raised px-5 py-2.5 text-[15px] font-medium not-disabled:hover:bg-lifted active:bg-lifted`;

/** Next to a title or in a row of a list. */
export const SMALL = `${BASE} min-h-10 bg-raised px-4 py-2 text-sm font-medium not-disabled:hover:bg-lifted active:bg-lifted`;

/** On the cloth of a table. */
export const ON_CLOTH = `${BASE} min-h-11 bg-black/25 px-5 py-2 text-sm font-medium not-disabled:hover:bg-black/40 active:bg-black/40`;

/** Looks like text: for what people rarely need. */
export const QUIET = `${BASE} min-h-10 px-3 py-2 text-sm font-medium text-muted hover:text-ivory`;

export const DANGER = `${BASE} min-h-12 bg-down/25 px-5 py-2.5 text-[15px] font-medium not-disabled:hover:bg-down/35`;

/** A round button with only an icon; it needs an `aria-label`. */
export const ICON = `${BASE} size-11 hover:bg-white/10 active:bg-white/15`;

/** Inside a sentence. */
export const LINK = "font-medium text-ivory underline underline-offset-4 hover:decoration-2";
