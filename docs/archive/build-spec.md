# PokerNight — Home Game Companion · Build Spec

> Working name: **PokerNight** (rename freely). This document is the source of truth for building the app. It is written for Claude Code: build in the phase order in §13, one focused area per session, smoke-test before each commit.

---

## 1. What we're building

A mobile-first web app that is the **operating system for a recurring home poker game** — the thing a friend group opens *during* the night to run it and *between* nights for the bragging rights. It is **not** a card-detector app; the card detector is one input to one feature.

The core loop:
1. A group plays a cash session.
2. Each player reports their own buy-ins and cash-out.
3. The app verifies the money balances, computes the **minimum set of payments** to settle, and deep-links everyone into Venmo/PayPal/Bit to pay.
4. Results roll into a **lifetime leaderboard** and an auto-generated **social feed** the group checks all week.

Everything else (hand logging, equity, tournament clock) hangs off that spine.

## 2. Target user & jobs-to-be-done

A casual-to-semi-serious **home game** of ~4–10 friends who play **cash games** at someone's house, with real money, on a recurring basis. Not casino players (phones are banned at casino tables — explicitly out of scope).

Jobs the app must do well:
- "Settle up at 1am without a Venmo scramble." (the killer job)
- "Who's actually up over the last 6 months?" (bragging rights / retention)
- "Did the money even balance, or did someone miscount chips?"
- "Remember that insane hand and share it with the group."
- "Run our occasional tournament night."
- "Track my own bankroll across every game I play — including ones not run in the app." (this is also the **solo onramp**: a single user gets value before any friends join)

## 3. Tech stack

Reuse the patterns the owner already has from the **PortfolioPilot** project — do not reinvent.

- **Backend:** Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2, PostgreSQL.
- **Frontend:** Next.js (App Router) + TypeScript + TailwindCSS. Mobile-first (most use is on a phone at a table).
- **Auth:** Auth.js v5 (`next-auth@beta`), Credentials provider, JWT session strategy carrying `user_id`. Backend verifies a dedicated `API_JWT_SECRET` (HS256, algorithm pinned) — port the exact mechanism from PortfolioPilot V8/V9a.
- **Migrations:** Alembic. (This is greenfield with many tables that will iterate — use real migrations here rather than the surgical-ALTER workflow. If the owner prefers manual SQL, keep a numbered `migrations/` folder instead, but pick one and be consistent.)
- **Infra:** Docker Compose (api, web, postgres). Deploy target later — keep it container-clean.
- **Card detection (Phase 3 only):** reuse the existing **PokerVision** YOLOv11 pipeline. Do **not** rebuild it. Import it as a module or stand it up as a small internal detection service. Apply the validated inference settings: `conf=0.35`, `agnostic_nms=True`, `imgsz=1280`.
- **Equity (Phase 3):** a library — evaluate `eval7` (C-accelerated, has Monte Carlo equity), `treys`, or `pokerkit`. Do **not** write a hand evaluator from scratch.

## 4. Architecture

Standard split:
- **Next.js frontend** holds Auth.js sessions, renders screens, calls the FastAPI backend with the API JWT in the `Authorization` header.
- **FastAPI backend** owns all business logic and the database. Stateless; all state in Postgres.
- The **tournament clock** (Phase 4) is almost entirely client-side (a timer on the host's device); only the reusable blind structures are persisted.

Money is stored as **integer minor units** (agorot/cents), never floats, to avoid rounding errors in settlement. Display formats to the group's currency.

## 5. Data model

All tables have `id` (UUID), `created_at`, `updated_at` unless noted. Money fields are `BIGINT` minor units. Card representation: a 2-char string in the detector's format, e.g. `"AS"`, `"10H"`, `"QD"`.

### users
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| email | text | unique |
| password_hash | text | bcrypt |
| display_name | text | |
| avatar_url | text | nullable |

### groups
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| name | text | e.g. "Thursday Night Poker" |
| invite_code | text | unique, short, shareable |
| currency | text | ISO code, default `ILS` |
| created_by | uuid | fk users |

### group_members
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| group_id | uuid | fk groups |
| user_id | uuid | fk users |
| role | enum | `host` \| `member` |
| display_name | text | name shown inside this group (defaults to user.display_name) |
| status | enum | `active` \| `removed` |
| unique | (group_id, user_id) | |

### sessions
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| group_id | uuid | fk groups |
| type | enum | `cash` \| `tournament` (v1 = cash) |
| title | text | nullable, e.g. "Dave's place" |
| location | text | nullable |
| played_on | date | |
| status | enum | `open` \| `settling` \| `closed` |
| created_by | uuid | fk users |
| closed_at | timestamptz | nullable |
| notes | text | nullable |

### session_players
One row per player per session. **Players edit their own row** (self-report).
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| session_id | uuid | fk sessions |
| user_id | uuid | fk users |
| cash_out | bigint | minor units, nullable until reported |
| confirmed | bool | player has confirmed their final numbers |
| unique | (session_id, user_id) | |

`buy_in_total` is **derived** = SUM(buy_ins.amount) for that (session, user). `net` is **derived** = cash_out − buy_in_total.

### buy_ins
Each buy-in / rebuy is its own row (enables "most rebuys" stats and a live running total).
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| session_id | uuid | fk sessions |
| user_id | uuid | fk users |
| amount | bigint | minor units |

### settlements
Computed when a session closes. Minimal transfer set.
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| session_id | uuid | fk sessions |
| from_user | uuid | debtor |
| to_user | uuid | creditor |
| amount | bigint | minor units |
| status | enum | `pending` \| `paid` |
| paid_at | timestamptz | nullable |

### feed_events
Auto-generated social feed items (Phase 2).
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| group_id | uuid | fk groups |
| type | enum | `session_result` \| `streak` \| `milestone` \| `badge` \| `hand_logged` \| `member_joined` |
| payload | jsonb | type-specific (e.g. winner, amount, streak length, hand_id) |
| created_at | timestamptz | feed ordering key |

### reactions
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| feed_event_id | uuid | fk feed_events |
| user_id | uuid | fk users |
| emoji | text | |
| unique | (feed_event_id, user_id, emoji) | |

### comments
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| feed_event_id | uuid | fk feed_events |
| user_id | uuid | fk users |
| text | text | |

### hands (Phase 3)
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| group_id | uuid | fk groups |
| session_id | uuid | fk sessions, nullable |
| logged_by | uuid | fk users |
| board | jsonb | array of cards, 3–5 |
| pot | bigint | nullable |
| tags | text[] | e.g. `bad_beat`, `hero_call`, `bluff` |
| photo_url | text | nullable |
| notes | text | nullable |

### hand_players (Phase 3)
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| hand_id | uuid | fk hands |
| user_id | uuid | nullable (may be a non-member name) |
| name | text | fallback label |
| hole_cards | jsonb | 2 cards |
| won | bool | |
| equity_by_street | jsonb | nullable, {flop: x, turn: y} for the bad-beat meter |

### blind_structures (Phase 4)
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| group_id | uuid | fk groups |
| name | text | |
| levels | jsonb | array of {level, small_blind, big_blind, ante, duration_min, is_break} |

### personal_entries (Phase 1B)
A user's manually-logged result for a game **not** run through a group session — the personal-tracker / solo-onramp source.
| field | type | notes |
|---|---|---|
| id | uuid | pk |
| user_id | uuid | fk users |
| played_on | date | |
| location | text | e.g. "Moshe's house", "Amanda's" |
| game_type | text | nullable, e.g. "NLH cash" |
| stakes | text | nullable, e.g. "1/2" |
| buy_in | bigint | minor units, nullable |
| cash_out | bigint | minor units, nullable |
| net | bigint | minor units, **required**; if buy_in & cash_out are both set, must equal cash_out − buy_in |
| duration_min | int | nullable (enables hourly rate) |
| notes | text | nullable |

---

## 6. Phase 1 — The Ledger (MVP, the spine)

The whole reason the app exists. Ships value night one. **No card detection involved.**

### Session lifecycle
`open` → players add buy-ins and set their cash-out → each player taps **Confirm** → host taps **Close**:
- On close, run the **balance check**: SUM(all cash_outs) must equal SUM(all buy_ins) (poker is zero-sum). If off, block close and show "Cash-outs are X over/short of buy-ins — recount" with the per-player breakdown. Host may override with an explicit confirmation (records who overrode).
- On a balanced close: generate `settlements` (algorithm in §10), set status `closed`, emit a `session_result` feed event.

### Permissions
- Any active member can **create** a session and add **their own** buy-ins / cash-out.
- A member can edit only **their own** session_player row and buy_ins while the session is `open`.
- The **host** can edit anyone's numbers (dispute resolution), close the session, and remove members.

### Screens
- **Groups list** — your groups, "create group", "join via code".
- **Group dashboard** — tabs: *Leaderboard* and (Phase 2) *Feed*. Header shows currency and member avatars.
- **Session detail (live)** — the screen open on the table. Per-player rows with a running buy-in total and a "+ rebuy" button; your own row is editable, others read-only; a prominent "Cash out" entry; live running pot total and a live balance indicator.
- **Settlement screen** — the magic moment. "Who pays whom", minimized; each line has a **Settle up** button that deep-links to Venmo/PayPal/Bit with amount + payee pre-filled; mark-as-paid toggles.
- **Leaderboard** — see stats below.
- **Group settings / members** — invite code, rename, currency, member list, host controls.

### Stats (leaderboard)
Computed by aggregation over `session_players` + `buy_ins`, scoped to a group, filterable by *all-time / this year / this month*:
- **Net profit** (the headline bragging number): SUM(net).
- **Biggest single night**: MAX(net).
- **Win rate**: COUNT(net > 0) / sessions played.
- **Sessions played**, **total buy-in volume**, **most rebuys**.
- **Current streak**: consecutive most-recent sessions with net > 0 (or < 0) — order by `played_on` and count from the latest.
- **Head-to-head**: net money flowed between two players = SUM(settlements from B to A) − SUM(settlements from A to B). Surface as "you've taken ₪230 off Mike this year."

### Endpoints (Phase 1)
```
POST   /groups                      create group
POST   /groups/join                 { invite_code }
GET    /groups                      my groups
GET    /groups/{id}                 group + members
PATCH  /groups/{id}                 rename / currency (host)
DELETE /groups/{id}/members/{uid}   remove member (host)

POST   /groups/{id}/sessions        create session
GET    /sessions/{id}               session + players + buy-ins + running totals
POST   /sessions/{id}/buyins        { amount }  (self)
DELETE /buyins/{id}                 remove a buy-in (self, while open)
PUT    /sessions/{id}/cashout       { amount }  (self)
POST   /sessions/{id}/confirm       mark my numbers confirmed (self)
POST   /sessions/{id}/close         balance-check + generate settlements (host)
GET    /sessions/{id}/settlements   the computed transfers
PATCH  /settlements/{id}            { status: paid }

GET    /groups/{id}/leaderboard?range=all|year|month
GET    /groups/{id}/headtohead?a={uid}&b={uid}
```

### Acceptance
A group can run a full night end-to-end, the balance check catches a deliberate ₪50 miscount, the settlement screen shows the minimal transfers, and the leaderboard reflects the result. All money math is exact (no float drift).

## 6B. Phase 1B — Personal Bankroll Tracker (the solo onramp)

A per-user, **cross-group** view of their own poker results — the personal counterpart to the group leaderboard. Crucially it also lets a player log games that were **never run through the app** (e.g. "23/5 at Moshe's, +₪100"; "1/6 at Amanda's, −₪50"), so it delivers value to a single user on day one, before any friends join. Build this early — it's the cold-start hook: track solo first, bring the group in later.

### Two data sources, one view
The personal bankroll is the union, for the logged-in user, of:
1. **Auto** — their `net` from every **closed** group session they played (location = session title/location, date = session.played_on). Pulled live; not copied.
2. **Manual** — `personal_entries` they add directly for games played elsewhere.

**Avoid double-counting:** the two sources are disjoint. Never auto-create a `personal_entry` for a group session. Make it explicit in the UI: *"Your PokerNight group games are counted automatically — add entries here only for games played elsewhere."*

### Manual entry
- **Quick path:** date + location + net (just `+100` / `−50`). This is the common case — fast logging.
- **Detailed path:** date + location + buy-in + cash-out (net derived) + optional game type, stakes, duration, notes.
- If both buy-in and cash-out are given, validate `net = cash_out − buy_in`.

### The mini-dashboard ("My Bankroll" — top-level, not group-scoped)
- **Lifetime net** — the big number, across everything (group + manual).
- **Range toggle** — all-time / this year / this month.
- **Cumulative profit graph** — running total over time (the classic poker bankroll line). The single most satisfying screen for a player; make it look good.
- **By location** — net per venue ("+₪340 at Moshe's, −₪120 at Amanda's, +₪80 casino").
- **Stat tiles** — sessions played, win rate, average session, biggest win, biggest loss; hours + hourly rate where `duration_min` is present.
- **Results timeline** — every result (group + manual) in date order, each row tagged by source, tappable to edit (manual) or open the session (group).

### Endpoints
```
POST   /me/entries                 create a manual entry
GET    /me/entries                 my manual entries
PATCH  /me/entries/{id}            edit (own only)
DELETE /me/entries/{id}            delete (own only)
GET    /me/bankroll?range=all|year|month
       -> { total_net, sessions_count, win_rate, avg_session,
            biggest_win, biggest_loss, hours, hourly_rate,
            by_location[], series[], timeline[] }
```
`/me/bankroll` does the union + aggregation server-side and returns everything the dashboard needs in one call. This endpoint is the part to test carefully (two sources, no double-count).

### Acceptance
A brand-new user with no group can add "+₪100 at Moshe's (23/5)" and "−₪50 at Amanda's (1/6)" and immediately see a lifetime net of +₪50, a two-point cumulative graph, and a by-location split. Once they also play a closed group session, its net appears in the same dashboard automatically — with no double-counting.

## 7. Phase 2 — Social Feed (the glue)

Turns the app from a twice-a-month tool into a daily check-in, and is the organic growth engine (the group's shared history lives here).

- **Auto-generated events**, never manual posting. Emit `feed_event` rows on: session close (`session_result` with winner + amounts), streak changes (`streak`: "Sarah's on a 3-session heater"), milestones (`milestone`: crossing ₪1000 lifetime, 50th session), badges (`badge`: biggest comeback, donated the most this month), member joins, and (Phase 3) logged hands.
- **Reactions** (emoji) and **comments** on any feed event.
- Streak / milestone / badge computation runs at session close (and a nightly job can backfill streaks). Keep the rules in one module so they're easy to tune.

### Endpoints
```
GET    /groups/{id}/feed?cursor=...      paginated feed
POST   /feed/{event_id}/reactions        { emoji }
DELETE /feed/{event_id}/reactions/{id}
POST   /feed/{event_id}/comments         { text }
GET    /feed/{event_id}/comments
```

### Acceptance
Closing a session posts a result card to the feed; a player who wins three sessions in a row triggers a streak event; reactions and comments work and update live.

## 8. Phase 3 — Hand Logger + Equity (where the detector earns its keep)

Reuse the **PokerVision** detector. The accuracy bar is low here — the user always confirms — so 94% + correction is fine.

### Hand logger
- One tap at showdown → camera → photo runs through the detector (`conf=0.35`, `agnostic_nms=True`) → returns the board + each player's hole cards as structured cards.
- **Confirmation screen**: show the detected cards over the photo; user fixes any misread card (reuse the existing card-correction UX). Include a **photo-quality gate** — if too few cards are detected or boxes are tiny (photo too far), prompt a retake before saving.
- Save a `hand` + `hand_players`; tag it (`bad_beat` / `hero_call` / `bluff`), optional pot + notes.

### Replay & share
- A clean **hand replay** view: board + hands + result + pot.
- Generate a **shareable hand card image** (server-side render or canvas) to drop in the group chat — this is the viral moment. Emit a `hand_logged` feed event.

### Equity calculator + bad-beat meter
- Standalone calculator: input (or camera-fill) your hand + board → win % / tie % / outs / pot odds, with a teaching line ("9 outs, flush draw — you need 4:1").
- **Bad-beat meter**: when a hand is logged with known hole cards, compute each player's equity at flop and turn via the library and store in `equity_by_street`. Display "you were 91% on the turn and lost." This stat will get screenshotted more than anything else — make it look good.

### Endpoints
```
POST   /hands/detect            multipart photo -> { board, players[], quality }
POST   /groups/{id}/hands       save a confirmed hand (+ emits feed event)
GET    /groups/{id}/hands       hand history
GET    /hands/{id}              hand + players + equities
GET    /hands/{id}/card-image   shareable PNG
POST   /equity                  { hole, board, opponents? } -> { win, tie, outs, pot_odds }
```

### Acceptance
A showdown photo produces a correct hand after at most a couple of corrections; the bad-beat meter shows believable street equities; the share image renders cleanly; a logged hand appears in the feed.

## 9. Phase 4 — Tournament Clock + Payouts (the host's tool)

Self-contained and mostly client-side — **can be built independently / in parallel** with other phases.

- **Blind structure editor**: create/save reusable structures (`blind_structures`) — levels with small/big blind, ante, duration, and break rows.
- **Clock**: full-screen timer the host props against the chips. Current level + blinds, time remaining, next level preview, audible/break alerts, pause/resume, skip. Runs on-device (no backend round-trips mid-game).
- **Payout calculator**: given prize pool + number of paid places, output splits. Sensible defaults — 1 place: 100; 2: 65/35; 3: 50/30/20; 4: 40/30/20/10 — editable, must sum to 100%.

### Acceptance
A host can configure a structure, run the clock through level changes and a break with alerts, and compute a 3-way payout from a prize pool.

---

## 10. Key algorithms

### Settlement minimization (debt simplification)
Input: list of `(user, net)` for a closed, balanced session (Σ net = 0).
```
creditors = [(u, net) for net > 0]   # owed money
debtors   = [(u, -net) for net < 0]  # owe money
sort both descending by amount
settlements = []
while debtors and creditors:
    d_user, d_amt = debtors[0]
    c_user, c_amt = creditors[0]
    pay = min(d_amt, c_amt)
    settlements.append((d_user -> c_user, pay))
    reduce both by pay; pop any that hit 0; re-sort
return settlements
```
Greedy is near-minimal and more than good enough in practice. Work in integer minor units so cents always reconcile.

### Streak
Order a player's sessions by `played_on` descending; count consecutive entries from the most recent that share the sign of `net`. Positive run ≥ 3 → "heater"; negative run ≥ 3 → "cooler".

### Equity / bad-beat
Use the chosen library's Monte Carlo equity (or exact when few unknowns). For the meter, evaluate at the flop (5 unknown community → board completion) and turn given the recorded hole cards.

### Payouts
`splits[i] = round(prize_pool * pct[i])`; assign any rounding remainder to first place so the total is exact.

---

## 11. Auth & permissions (summary)

- Auth.js v5 Credentials + JWT (port from PortfolioPilot). Backend verifies `API_JWT_SECRET` (HS256, algorithm pinned). `useUserId()`-style hook on the frontend.
- Every endpoint resolves the caller's `user_id` from the JWT and checks group membership.
- **Self-report rule:** a member may write only their own `session_player` / `buy_ins` rows while the session is `open`.
- **Host rule:** edit any member's numbers, close sessions, remove members, edit group + structures.

## 12. Out of scope / non-goals

- Casino play (phones banned at tables).
- Real-money processing inside the app — settlement only *deep-links* to Venmo/PayPal/Bit with pre-filled amounts; the app never moves money.
- Real-time multiplayer state of a live hand / online play. This tracks and records games played in person.
- Gambling against the house, odds-for-betting, or anything that turns it into a gambling product (keeps it on the right side of app-store policy; the bankroll/responsible-play framing is deliberate).

---

## 13. Build order for Claude Code

One focused area per session; plan the steps, then write code; smoke-test before committing.

**Phase 1 — Ledger**
1. Scaffold: FastAPI + Next.js + Postgres + Docker Compose + Alembic + Auth.js skeleton (port PortfolioPilot auth wiring).
2. Auth end-to-end: Credentials login, JWT session, backend `API_JWT_SECRET` verify, `useUserId()`.
3. Models + first migration: `users`, `groups`, `group_members`. Group create / join-by-code / list endpoints + screens.
4. Models + migration: `sessions`, `session_players`, `buy_ins`. Create session; self buy-in / rebuy / cash-out endpoints; live session screen.
5. Session lifecycle: confirm, balance check, close. Block close on imbalance with breakdown.
6. Settlement algorithm + generation on close + settlement screen with payment deep-links + mark-paid.
7. Leaderboard + stats aggregation + screen. Then head-to-head.

**Phase 1B — Personal Bankroll** (buildable right after step 2/auth as the solo onramp; the auto-pull part in 1B.2 needs sessions from steps 4–5)
- 1B.1 `personal_entries` model + migration + `/me/entries` CRUD + the "Add entry" form (quick net + detailed buy-in/cash-out).
- 1B.2 `/me/bankroll` aggregation endpoint — union manual entries with closed group-session nets; seed test data and verify totals with no double-counting.
- 1B.3 "My Bankroll" dashboard screen: lifetime net, range toggle, stat tiles, by-location breakdown, results timeline.
- 1B.4 Cumulative profit graph.

**Phase 2 — Feed**
8. `feed_events` model + emit on session close. Feed endpoint + screen.
9. Reactions + comments.
10. Streak / milestone / badge module + events.

**Phase 3 — Hands + Equity**
11. Wire the PokerVision detector as a module/service with the validated settings. `POST /hands/detect`.
12. `hands` + `hand_players` models; confirm/correct UI + photo-quality gate; save hand; hand history.
13. Shareable hand-card image + `hand_logged` feed event.
14. Equity library integration: `/equity` endpoint + calculator screen.
15. Bad-beat meter: compute + store street equities on logged hands; display.

**Phase 4 — Tournament (parallelizable)**
16. `blind_structures` + editor + full-screen clock.
17. Payout calculator.

## 14. Conventions & guardrails

- Conventional commits (`feat:`, `fix:`, `chore:`), scoped per area.
- One–two files per session; write a short step plan before code; smoke-test before every commit; run git from repo root; backend venv always activated.
- Money is **integer minor units** everywhere; format only at the display edge. No floats in money math.
- Keep tunable rules (streaks, badges, payout %, settlement) in dedicated modules so they're easy to change without hunting.
- Reuse, don't rebuild: PortfolioPilot for auth/stack patterns; PokerVision for detection; a library for equity.
- Mobile-first: every screen is designed for a phone held at a table first, desktop second.
