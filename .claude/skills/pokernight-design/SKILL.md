---
name: pokernight-design
description: >-
  PokerNight's design system and UI conventions — the dark emerald-felt poker
  aesthetic, color/spacing/typography tokens, and ready-to-use component recipes
  (page shells, cards, buttons, inputs, badges, loading/empty/error states, the
  felt table, money formatting). Load this WHENEVER touching the PokerNight web
  frontend (web/, Next.js 16 + Tailwind v4): building or restyling any screen or
  component, adding a button/form/list/section, polishing layout or spacing, or
  reviewing UI for consistency. Use it even when the user just says "make this
  nicer", "add a page/section", "fix the styling", or "polish the app" without
  naming the design system — staying on-system is the point.
---

# PokerNight design system

PokerNight is a home-poker-night companion: log games, settle up, track your
bankroll, save hands. It should feel like **the calm, premium felt table** —
dark, focused, a little luxe, never loud. Mobile-first (people use it at the
table on a phone). The job of this skill is to keep every screen feeling like
the same app, so new work looks designed, not bolted on.

When in doubt, **match the surrounding code** — these tokens describe what's
already there. Reuse the shared components in `web/lib/` rather than
re-implementing them.

## The feel (north star)

- **Dark felt, not flat black.** The page is near-black; surfaces float just
  above it with subtle translucency and a hairline border. Depth comes from
  layered translucency + borders, never from shadows or gradients.
- **Emerald = action, gold = glory.** Emerald is the one brand/action color
  (buttons, links, "you"). Amber-gold is reserved for *winning* — winner
  banners, the pot, the 🏆/★. Don't spend gold on ordinary UI or it stops
  meaning "winner".
- **Quiet by default, color on meaning.** Most text is muted grey; color shows
  up only to signal something (win/loss, action, winner, danger). A screen
  that's mostly greyscale with one or two emerald/gold moments is correct.
- **Roomy and scannable.** Generous vertical gaps, one clear action per screen,
  short labels. It's a phone at a poker table — glanceable beats dense.

## Tokens

Use these exact Tailwind classes; they're the established vocabulary. Base page
is `#0a0a0a` bg / `#ededed` text (set in `globals.css`).

### Surfaces & borders (depth via layering)
- **Page background**: inherit the body (`#0a0a0a`). Don't put a colored bg on
  the outer `<main>`.
- **Card / tile**: `rounded-xl border border-neutral-800 bg-neutral-900/60`
  (interactive/list items) or `bg-neutral-900/40` (passive panels).
- **Inset / quiet panel**: `rounded-lg border border-neutral-800 bg-neutral-900/40`.
- **Felt table** (the signature "Felt & Foil" treatment): a polished rail wrapping a top-lit felt panel. Use the shared tokens in `@/lib/felt` (`RAIL`, `FELT`, `FELT_INSET`) as inline `style` backgrounds — `<div className="rounded-3xl p-1.5 shadow-xl" style={{background:RAIL}}><div className="rounded-[1.3rem] p-4" style={{background:FELT,boxShadow:FELT_INSET}}>…</div></div>`. The winner's seat uses `WINNER_SEAT` (gold foil rail + halo); the winner banner uses `FOIL` + `FOIL_SHEEN` with dark `text-amber-950`. Gold is the *win* moment — don't reuse the foil elsewhere.
- **Hover on interactive surfaces**: `border-neutral-700` (border lightens) +
  `transition`. Don't change the fill on hover for cards — lighten the border.
- **Radii**: `rounded-lg` for controls/inputs/list rows, `rounded-xl` for cards,
  `rounded-2xl` for the felt table / hero blocks, `rounded-full` for pills.

### Text scale (muted by default)
- **Screen title (h1)**: `text-2xl font-bold tracking-tight`, usually led by one
  emoji (`🃏`, `📈`, `🖼️`, `⚙️`).
- **Section header (h2)**: `text-sm font-semibold text-neutral-400` (this exact
  combo is the standard — 14 places use it).
- **Body**: default `#ededed`. **Secondary/labels**: `text-neutral-400`.
  **Hints/meta**: `text-neutral-500`. **Faint/placeholder**: `text-neutral-600`.
- **Tiny meta** (dates, counts): `text-xs` (or `text-[11px]` / `text-[10px]`
  for chips). Never below ~10px.

### Accents (color = meaning)
- **Emerald — action & "you"**: `emerald-500` (button fills), `emerald-400`
  (links/hover, `text-emerald-400 hover:underline`), `emerald-300` (emphasis on
  dark), `emerald-500/15` + `text-emerald-300` (subtle badge).
- **Amber-gold — winner / pot / glory**: `border-amber-500/40 bg-amber-500/10`
  block, `text-amber-200` (heading), `text-amber-300/80` (subtext). The winner
  marker is `🏆`/`👑`/`★`.
- **Money**: green up / red down / grey flat — always via `netClass()` and
  `netLabel()`/`formatMinor()` from `@/lib/money` (never hand-format currency).
- **Danger**: `text-red-400` (destructive link), red error panel (below).

## Layout

- **Page shell** (the standard — 21 screens use it):
  ```tsx
  <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
  ```
  `max-w-md` is the default (phone column). Use `max-w-2xl` only for grids/
  galleries that need the width. Vertical rhythm is `gap-6` between major
  blocks, `gap-2`/`gap-3` within a list.
- **Back link** is the first child, top-left:
  ```tsx
  <Link href="…" className="text-sm text-neutral-500 hover:text-neutral-300">← Back to …</Link>
  ```
- **Header row** (title + one action) uses `flex items-center justify-between`.

## Component recipes

Copy these and adapt. They encode the conventions so you don't re-derive them.

**Section** (header + content):
```tsx
<section>
  <h2 className="mb-2 text-sm font-semibold text-neutral-400">Members</h2>
  …
</section>
```

**Primary button** (the one main action — emerald fill, black text):
```tsx
<button className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50">
  Save hand
</button>
```

**Secondary button** (outline, quiet):
```tsx
<button className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900">
  Cancel
</button>
```

**Text input / select**:
```tsx
<input className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600" />
```

**List row / nav card** (tappable):
```tsx
<Link className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700">
  <span className="font-medium">Label</span>
  <span className="text-xs text-neutral-500">meta →</span>
</Link>
```

**Badge / pill**:
```tsx
<span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">Host</span>
```

**Loading**: `<p className="text-sm text-neutral-600">Loading…</p>`

**Empty state** (explain + point to the next action):
```tsx
<p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
  No hands yet — open a session and tap “Log the hand”.
</p>
```

**Error**:
```tsx
<p className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300">{error}</p>
```

**Winner banner** (amber-gold, the celebratory moment):
```tsx
<div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-5 text-center">
  <div className="text-3xl">🏆</div>
  <p className="mt-1 text-lg font-bold text-amber-200">{name} wins</p>
  <p className="text-sm text-amber-300/80">{winningHand}</p>
</div>
```

**Reuse, don't rebuild**: playing cards → `PlayingCard`/`CardChip`/`CardEditor`
in `@/lib/card-editor`; hand galleries → `HandGalleryGrid` in `@/lib/hand-gallery`;
money → `@/lib/money`; range toggles → `@/lib/range-toggle`; the bankroll/group
currency → don't hardcode "ILS", use the per-hand/`useMyCurrency` value.

## Interaction & motion

- Add `transition` to anything that changes on hover (border, bg, opacity).
  Keep it subtle — color/border shifts, not transforms (except `active:scale-98`
  on a few buttons). No bounce, no long durations.
- Disabled = `disabled:opacity-50`.
- Every list/grid screen needs the three states: **loading**, **empty**, and
  **error** — wire all three, not just the happy path. A screen that only
  handles the loaded state feels broken the moment the network hiccups.

## Accessibility & polish (the difference between fine and good)

- **Contrast**: muted greys are for secondary text; don't drop primary content
  to `neutral-600`. If a user must read it, it's `#ededed`/`neutral-300`+.
- **Tap targets**: buttons/links at least ~40px tall (`py-2.5`+); it's a phone.
- **One primary action per screen** — only one emerald-filled button; everything
  else is secondary/outline. Competing primary buttons flatten the hierarchy.
- **Alignment & rhythm**: consistent `gap-*`, consistent left edge, numbers
  right-aligned in rows. Misaligned padding is the #1 thing that reads "unfinished".
- **Truncate** long user text (`truncate`, `min-w-0`) so one long group/player
  name can't break a row.
- **Icons/emoji**: one leading emoji per title is the house style; don't sprinkle
  them mid-text. The winner marker (★ drawn as a polygon in the PNG renderer) is
  font-independent — keep it that way for shared images.

## How to apply

1. Start from the **page shell** + back link + title.
2. Build with the **component recipes** above; pull shared components from
   `web/lib/` before writing new ones.
3. Wire **loading / empty / error** for any data screen.
4. Run the **polish checklist** before calling it done:
   - One primary (emerald) action, the rest secondary?
   - Color only where it carries meaning (gold=winner, green/red=money, emerald=action)?
   - Muted text hierarchy correct (title → label → hint)?
   - Consistent `gap`/padding; long text truncates; numbers aligned?
   - Hover/disabled/transition on interactive elements?
   - Reused `lib/` components and `money` helpers instead of re-implementing?
5. `npx tsc --noEmit` and `npm run build` clean.

The goal isn't to follow rules rigidly — it's that someone opening a new screen
should feel it's the same calm, premium poker app as every other screen.
