---
name: pokernight-design
description: PokerNight's design system and UI conventions — "Your table": every group is a poker table with its own cloth, every player a clay chip, one ivory button per screen, gold only for the winner. Covers tokens, shared components in web/lib, wording, layout for phone and laptop, states and accessibility. Load this WHENEVER touching the PokerNight web frontend (web/, Next.js 16 + Tailwind v4): building or restyling any screen or component, adding a button/form/list/section, polishing layout or spacing, writing text the user reads, or reviewing UI for consistency. Use it even when the user just says "make this nicer", "add a page/section", "fix the styling", or "polish the app" without naming the design system — staying on-system is the point.
---

# PokerNight design system: "Your table"

People use this app at the table, on a phone, between two hands. So a screen shows the
table they are sitting at, not a list of settings about it. If you have to choose between
looking clever and being read at a glance, be read.

The code is the source of truth. This page says what the pieces are for; look into
`web/lib` for how they work, and reuse them before you write a new one.

## Five rules

1. **A group is a table with its own cloth.** Its color comes from its id (`clothFor`), so
   it is the same on every phone and nobody picks or stores it. The cloth is the top of the
   screen; everything else slides over it.
2. **A person is a clay chip with their initial** (`Chip`). Wrap a screen in
   `ChipColors ids={…}`, with the members in the order they joined, and everyone at the
   table gets a different color.
3. **One ivory button per screen** (`PRIMARY`), like the dealer button. It is the one thing
   to do now. Everything else is `SECONDARY` or quieter.
4. **Gold is for the winner** (`foil`), and for nothing else: not for a call to action, not
   for a badge.
5. **Green and red are for money** (`Net`, `netClass`), always with a plus or a minus, and
   never on cloth, where they can't be read. Amounts on cloth are ivory.

And no emoji as icons, no grey boxes with a hairline border, no gradients of your own.

## Tokens (`web/app/globals.css`)

| Token | For |
|---|---|
| `room` | the page: the dark room around the tables |
| `panel`, `raised`, `lifted` | a surface, a button on it, that button pressed |
| `ivory`, `muted`, `faint` | text: what matters, what explains it, what can be skipped |
| `up`, `down` | money won and lost. Told apart by color-blind people too: keep them |
| `gold`, `ink` | foil, and the lettering on it |
| `card`, `card-red`, `card-black` | playing cards |

`cloth` (with `--cloth` as inline style) and `foil` are utilities. Surfaces are told apart
by their lightness, not by borders. Corners are round: 28–30px for a big surface, `3xl` for
a panel, `2xl` for a field or a row, `full` for a button.

## Text

Rubik, for Latin and Hebrew. A tab's own title is 26px bold; below a back arrow the title is
small and centered. Section headings are `text-lg font-semibold tracking-tight`. Body text is
15–17px, and nothing is smaller than 12px. Fields are 16px, or an iPhone zooms in on them.

**Words.** In code and in the API it is a *group* and a *session*; people read *table* and
*night*. Write as you would talk to a friend at the table: "Who won?", "Noa hasn't cashed
out", "One payment left". A button says what it does, with the amount if there is one:
"Buy in ₪100", not "Submit". An error says what happened and what to do next.

**Names can be Hebrew.** A name on a line of its own is a `Name`. Inside a sentence it goes in
a `<bdi>`, and the sentence in a block-level element, or the row flips. Free text gets
`dir="auto"`.

## Layout

- `Screen` is a page in the dark room, and with `tab` it carries the navigation. `ClothScreen`
  is a table: `top` is on the cloth, the children slide over it.
- On a phone there is one column. On a laptop (`lg:`) a `ClothScreen` puts the two parts side
  by side, and `Screen wide` leaves room for two columns. Look at both.
- Blocks are 24px apart (`gap-6`), things in a list 4–12px.
- The four tabs are Tables, Money, Hands and You. A page below one of them has a back arrow
  and no tabs.
- A small task opens in a `Sheet`; a big one gets a page.

## Pieces to reuse

| For | Use |
|---|---|
| Buttons | the classes in `lib/button.ts`; links can wear them too |
| Fields | `Field` + `INPUT`, `MoneyInput`, `Toggle`, `Segments` for a few choices |
| The table from above | `PokerTable`; small and lying on its side: `Oval` |
| A showdown | `HandTable` + `HandSeat`; to fill in: `useDeal`, `DealTable`, `DealPicker`, `useShowdown` |
| The winner | `WinnerCard` |
| Money | `formatMinor`, `netLabel`, `Net`, `BigNet`. Never format an amount by hand |
| Numbers | `Tiles` + `Tile` |
| Dates | `lib/day.ts` for days, `lib/dates.ts` for moments |
| Icons | `Icon`: line icons that take the color of the text |
| Pictures from the API | `lib/share-image.tsx`; the API draws them with `services/drawing.py` |
| What this phone remembers | `useStored` in `lib/use-stored.ts`; `undefined` until the page runs in the browser |
| A screen that must not go dark | `useAwake` in `lib/use-awake.ts` |
| Loading, empty, error | `ScreenState` for a whole screen; `Loading`, `Empty`, `ErrorNote` inside one |

Icons, the link preview and the store pictures are drawn from these same pieces:
`npm run pictures`, while the app is running.

## Every screen

- **Loading, empty and error** are all there. An empty screen says why it is empty and what
  to do about it. After an error people can try again, and what they typed is still there.
- **A small screen first:** 320px wide, one hand, a thumb. Things to tap are at least 40px
  high, 44px where a miss would hurt.
- **Screen readers:** a button with only an icon has an `aria-label`; a chip is hidden, as the
  name is next to it; a change people wait for is in an `aria-live` region.
- **Long names** end in "…" (`min-w-0` and `truncate`) and never push an amount away. A
  grid with one column says so (`grid-cols-1`), or a long name makes the page wider.
  Amounts are right-aligned, with `tabular-nums`.
- **Editing stays out of the way:** a pencil, or a tap on a person. Forms don't stand open.
- **Motion** is short and means something: a sheet rises, a chip lands. The app respects
  `prefers-reduced-motion`.

## Before you call it done

1. `npm run typecheck`, `npm run lint` and `npm test` are clean.
2. You have looked at it on a phone and on a laptop, with a Hebrew name, a very long name,
   and nothing in it yet.
3. There is one ivory button, and gold only where somebody won.
