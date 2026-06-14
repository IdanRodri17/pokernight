# PokerNight — Claude Code Prompt Playbook

Paste-ready prompts for every step in `PokerNight_build_spec.md`. Work top to bottom.

## How to use
- **One prompt per Claude Code session**, in order. Each assumes `PokerNight_build_spec.md` is in the repo root.
- Every prompt tells CC to **plan before coding** and to **smoke-test + commit** at the end — keep holding it to that.
- If a prompt clearly spans more than one–two files (e.g. backend models *and* a screen), let CC do it as **two commits / two sessions** (backend first, then frontend) per the repo convention.
- Review the diff before each commit.

## What's new vs the spec (guest mode)
Two prompts below (**Auth** and **Guest Winner Identifier**) add a *no-signup* path: the sign-up page links to a public `/winner` route that runs the existing PokerVision pipeline, and after showing the winner it prompts the visitor to sign up to save the hand. This reuses the detection + winner code you already have. (Say the word and I'll fold this into the spec's §8 + build order too.)

---

# Setup

### P0 — Scaffold
```
Read PokerNight_build_spec.md (§3, §4, §13 step 1). Set up the project skeleton — no features yet, just a clean running shell. Plan the steps first.

Create a monorepo:
- /backend — FastAPI (Python 3.11), SQLAlchemy 2.0, Pydantic v2, Alembic initialized, a /health endpoint, config via Pydantic Settings (env: DATABASE_URL, API_JWT_SECRET, CORS_ORIGINS — strict CORS, never "*").
- /web — Next.js (App Router) + TypeScript + TailwindCSS, mobile-first, a placeholder landing page.
- docker-compose.yml — services postgres, api, web; api waits for postgres; Alembic migrations run on api start.
- Root README with run instructions.

Mirror the structure and conventions of my PortfolioPilot repo. Goal: `docker compose up` brings the web app up, /health returns ok and connects to postgres. Smoke test, commit (chore: scaffold).
```

### P1 — Auth (with the guest-mode link)
```
Read PokerNight_build_spec.md (§3 Auth, §11). Build auth end-to-end, porting the exact mechanism from PortfolioPilot V8/V9a. Plan first.

Backend:
- users table (model + Alembic migration) per §5.
- Signup + login endpoints (bcrypt; use a heredoc for any seed to avoid Git Bash `$` mangling).
- Mint a dedicated API JWT (HS256, algorithm pinned) the frontend sends as `Authorization: Bearer`; a dependency that resolves current user_id from it and 401s otherwise.

Frontend:
- Auth.js v5 (next-auth@beta), Credentials provider, JWT session strategy carrying user_id; a useUserId() hook; route-protection middleware for the authed app.
- A dark, clean, mobile-first sign-up / login page.
- IMPORTANT: on that page add a clearly visible secondary option — "Just want to see who won? Try it without an account →" — linking to /winner (the guest winner identifier, built in the next prompt). Make it obvious, not buried. The /winner route must NOT be behind auth.

A logged-in user reaches a protected /app page; a logged-out user is redirected to login EXCEPT for /winner. Add a couple of auth tests. Smoke test, commit (feat: auth).
```

### P-Guest — Guest Winner Identifier (public, the conversion hook)
```
Read PokerNight_build_spec.md (§3 Card detection, §8). Build the GUEST winner identifier — a public, no-auth feature that is the conversion hook from the sign-up page. REUSE the existing PokerVision pipeline; do NOT rebuild detection, grouping, or winner logic. Plan first.

Bring the PokerVision detection + card-grouping + hand-evaluator code into this project — either as a module in /backend or as a sibling service the api calls (choose based on keeping the main api image reasonable, since it pulls torch/ultralytics). Apply the validated settings: conf=0.35, agnostic_nms=True, imgsz=1280.

Backend:
- POST /public/winner (NO auth) — multipart photo -> detect -> group into player1 / community / player2 -> evaluate -> return { cards, players, community, winner }.

Frontend:
- Public route /winner (no auth): upload/take a photo -> show detected cards + the winner, with the existing card-correction UX so a misread card can be fixed and re-evaluated.
- AFTER a result is shown, pop a soft, dismissible modal: "Want to keep this hand? Sign up to save it and track your games" with a Sign-up CTA. Non-blocking — they can keep using /winner without an account.

Flow works end to end: landing -> /winner -> upload -> winner -> sign-up prompt. Smoke test, commit (feat: guest winner identifier).
```

---

# Phase 1 — The Ledger

### Step 3 — Groups & membership
```
Read PokerNight_build_spec.md (§5, §6 step 3). Build groups + membership. Plan first.

Backend (models + migration): groups, group_members per §5 (roles host/member, status active/removed, invite_code short+unique).
Endpoints (auth'd, caller from JWT):
- POST /groups (creator becomes host)
- POST /groups/join { invite_code }
- GET /groups (my groups)
- GET /groups/{id} (group + members; members only)
- PATCH /groups/{id} (rename/currency; host only)
- DELETE /groups/{id}/members/{uid} (host only)
Frontend: groups list (create / join-by-code) + a group dashboard shell with members view + invite code.
Enforce membership on reads and host-only on host actions. Tests for join-by-code and the host-only guard. Smoke test, commit (feat: groups).
```

### Step 4 — Cash sessions (self-reported)
```
Read PokerNight_build_spec.md (§5, §6 step 4 + Session lifecycle/Screens/Permissions). Build cash sessions with self-reported buy-ins/cash-outs. Plan first.

Backend (models + migration): sessions, session_players, buy_ins per §5. Money as BIGINT minor units.
Endpoints (auth'd):
- POST /groups/{id}/sessions (cash; any member)
- GET /sessions/{id} (session + players + buy-ins + derived buy_in_total and net per player)
- POST /sessions/{id}/buyins { amount } (self only, while open)
- DELETE /buyins/{id} (self only, while open)
- PUT /sessions/{id}/cashout { amount } (self only)
Self-report rule: a member writes only their OWN session_player/buy_ins rows while status=open; host may edit anyone.
Frontend: the live session screen — per-player rows with running buy-in total + "+ rebuy", own row editable / others read-only, a prominent cash-out entry, and a live balance indicator (Σ cash_outs vs Σ buy_ins). Tests for the self-only write guard. Smoke test, commit (feat: sessions).
```

### Step 5 — Session lifecycle + balance check
```
Read PokerNight_build_spec.md (§6 Session lifecycle, §10). Add the close flow. Plan first.

- POST /sessions/{id}/confirm — mark my numbers confirmed (self).
- POST /sessions/{id}/close — host only. Run the BALANCE CHECK: Σ cash_outs must equal Σ buy_ins (integer minor units). If off, return the per-player breakdown + over/short amount and DO NOT close. Allow an explicit host-override flag that records who overrode. On a balanced/overridden close: status=closed, set closed_at (settlements come next step).
Frontend: a per-player confirm control + a host "Close night" action that surfaces the imbalance breakdown when it doesn't balance.
Tests: balanced close succeeds; a deliberate imbalance is blocked with the right breakdown. Smoke test, commit (feat: session close + balance check).
```

### Step 6 — Settlement
```
Read PokerNight_build_spec.md (§6 Settlement screen, §10 Settlement minimization). Plan first.

Backend: settlements table (migration). On session close, compute the minimal transfer set with the greedy debt-simplification algorithm in §10 (integer minor units; sort debtors/creditors desc, match largest-with-largest, repeat). Persist them.
- GET /sessions/{id}/settlements
- PATCH /settlements/{id} { status: paid }
Frontend: the settlement screen — "who pays whom", minimized; each line has a "Settle up" button that deep-links to the configured payment app (Bit / PayBox / PayPal) with amount + payee pre-filled, plus a mark-as-paid toggle.
Tests: a 6-player net set collapses to a minimal set and every balance nets to zero. Smoke test, commit (feat: settlement).
```

### Step 7 — Leaderboard + head-to-head
```
Read PokerNight_build_spec.md (§6 Stats, §10 Streak). Plan first.

Backend (aggregation over session_players + buy_ins + settlements, group-scoped, range=all|year|month):
- GET /groups/{id}/leaderboard -> per member: net profit, biggest single night, win rate, sessions played, total buy-in volume, most rebuys, current streak (consecutive same-sign nets from the latest by played_on).
- GET /groups/{id}/headtohead?a&b -> net flowed between two players = Σ settlements B->A − Σ A->B.
Frontend: leaderboard screen (sortable by net), a member-detail stats view, and a head-to-head view. Keep streak logic in its own module. Tests for the streak counter and head-to-head math. Smoke test, commit (feat: leaderboard).
```

---

# Phase 1B — Personal Bankroll Tracker

> Buildable right after Auth as the solo onramp. 1B.2 needs closed sessions (steps 4–5) for the auto-pull; you can do 1B.1/1B.3/1B.4 with manual data first and add the group union after.

### 1B.1 backend — entries model + CRUD
```
Read PokerNight_build_spec.md. You're building Phase 1B, step 1B.1 — backend only this session. Plan first.

Add the personal_entries table exactly per §5 (user_id, played_on, location, game_type, stakes, buy_in, cash_out, net, duration_min, notes; money as BIGINT minor units). SQLAlchemy 2.0 model + Alembic migration.
CRUD endpoints, all scoped to the authenticated user (user_id from the API JWT), per §6B:
- POST /me/entries — accept either net alone OR buy_in + cash_out; if both given, validate net == cash_out - buy_in and reject (422) otherwise.
- GET /me/entries — caller's entries, newest first.
- PATCH /me/entries/{id} — own rows only (404 if not owner).
- DELETE /me/entries/{id} — own rows only (404 if not owner).
Pydantic v2 schemas. A user can never see/touch another user's entries. Tests: net-only create, buy_in+cash_out create, the validation rejection, the not-owner 404. Smoke test, commit (feat: personal entries).
```

### 1B.1 frontend — add-entry form
```
Read PokerNight_build_spec.md (§6B Manual entry). Build the "Add entry" form (1B.1 frontend). Plan first.

A mobile-first form hitting /me/entries with two paths:
- Quick: date + location + net (single +/- amount).
- Detailed (expandable): date + location + buy-in + cash-out (net auto-computed and shown) + optional game type, stakes, duration, notes.
Client-side validate that quick-net OR both buy-in+cash-out is provided. After save, route to the My Bankroll dashboard. Add an edit mode reusing the same form for PATCH. Smoke test, commit (feat: add-entry form).
```

### 1B.2 — bankroll aggregation (test this one carefully)
```
Read PokerNight_build_spec.md (§6B Two data sources + Endpoints). Build GET /me/bankroll. Plan first.

For the authenticated user, return ONE aggregated payload combining two DISJOINT sources:
1. Manual: their personal_entries.
2. Auto: their net from every CLOSED group session they played (location = session title/location, played_on = session.played_on). Pull live; never copy into personal_entries.
Do NOT double-count. Support range=all|year|month.
Return: { total_net, sessions_count, win_rate, avg_session, biggest_win, biggest_loss, hours, hourly_rate, by_location[{location,net,count}], series[{date,cumulative_net}], timeline[{date,location,net,source}] }.
Seed test data (manual entries + a couple of closed sessions with this user) and write tests asserting total_net = manual + group nets with NO duplication, and that by_location/timeline include both sources. Smoke test, commit (feat: bankroll aggregation).
```

### 1B.3 — My Bankroll dashboard
```
Read PokerNight_build_spec.md (§6B mini-dashboard). Build the "My Bankroll" screen (top-level, not group-scoped) from /me/bankroll. Plan first.

Mobile-first: a big lifetime-net number, a range toggle (all/year/month), stat tiles (sessions, win rate, avg session, biggest win, biggest loss, hours + hourly rate when present), a by-location breakdown, and a results timeline where each row is tagged by source (group vs manual) — manual rows open the edit form, group rows link to the session. Include the note: "Your group games are counted automatically; add entries here only for games played elsewhere." (Graph comes next.) Smoke test, commit (feat: bankroll dashboard).
```

### 1B.4 — cumulative graph
```
Read PokerNight_build_spec.md (§6B). Add the cumulative profit graph to My Bankroll. Plan first.

Render series[] from /me/bankroll as a cumulative profit-over-time line (the classic bankroll curve) — responsive, mobile-first, up/down coloring, tooltip on points, reflecting the active range toggle. Use a lightweight chart lib. Smoke test, commit (feat: bankroll graph).
```

---

# Phase 2 — Social Feed

### Step 8 — Feed
```
Read PokerNight_build_spec.md (§5 feed_events, §7). Plan first.

Backend: feed_events table (migration). Emit a session_result event on session close (winner + amounts).
- GET /groups/{id}/feed?cursor= (paginated, newest first).
Frontend: a Feed tab on the group dashboard rendering event cards (start with session_result). Keep event creation in one module so more types are easy to add. Test that closing a session creates a feed event. Smoke test, commit (feat: feed).
```

### Step 9 — Reactions & comments
```
Read PokerNight_build_spec.md (§5 reactions/comments, §7). Plan first.

Backend: reactions, comments tables (migration) + endpoints POST/DELETE /feed/{id}/reactions and POST/GET /feed/{id}/comments (auth'd, members only; one reaction per emoji per user).
Frontend: emoji reactions + a comment thread on each feed card, updating optimistically. Tests for the membership guard and the unique-reaction constraint. Smoke test, commit (feat: feed reactions + comments).
```

### Step 10 — Streaks, milestones, badges
```
Read PokerNight_build_spec.md (§7, §10 Streak). Plan first.

Add a streaks/milestones/badges module that runs at session close and emits feed_events: streak (≥3 same-sign sessions → heater/cooler), milestone (currency thresholds, Nth session), badge (biggest comeback, most donated this month). Keep ALL rules in this one module so they're tunable. A nightly job (or a manual endpoint for now) can backfill streaks. Test: a 3-session winning run emits a heater. Smoke test, commit (feat: streaks + badges).
```

---

# Phase 3 — Hands + Equity

### Step 11 — Shared detection + /hands/detect
```
Read PokerNight_build_spec.md (§3 Card detection, §8). The detection endpoint already exists from the guest winner identifier — REUSE it, don't rebuild. This step wires detection for the authed hand-logger. Plan first.

Add POST /hands/detect (auth'd): multipart photo -> { board, players[], quality } using the same PokerVision pipeline (conf=0.35, agnostic_nms=True, imgsz=1280) as /public/winner. Include a quality signal (cards detected, median box size) so the UI can prompt a retake. Refactor so the guest and authed routes share ONE detection module. Smoke test, commit (refactor/feat: shared detection + /hands/detect).
```

### Step 12 — Hand logger (models + capture/confirm UI)
```
Read PokerNight_build_spec.md (§5 hands/hand_players, §8 Hand logger). Plan first.

Backend: hands, hand_players tables (migration). POST /groups/{id}/hands (save a confirmed hand: board, players, tags, optional pot/notes), GET /groups/{id}/hands (history), GET /hands/{id}.
Frontend: from a session, a "Log the hand" camera flow -> /hands/detect -> a confirmation screen showing detected cards over the photo with the card-correction UX + a photo-quality gate (prompt a retake if too few/too-small cards) -> save with tags (bad_beat / hero_call / bluff). A hand-history list. Smoke test, commit (feat: hand logger).
```

### Step 13 — Shareable hand card + feed event
```
Read PokerNight_build_spec.md (§8 Replay & share, §7). Plan first.

Add GET /hands/{id}/card-image -> a clean shareable PNG (board + hands + result + pot). Emit a hand_logged feed event when a hand is saved, rendering it in the feed with the image. Add a hand-replay view (board + hands + result). Smoke test, commit (feat: shareable hand + feed).
```

### Step 14 — Equity calculator
```
Read PokerNight_build_spec.md (§3 Equity, §8 calculator, §10). Plan first.

Integrate an equity library (evaluate eval7 / treys / pokerkit — do NOT build a hand evaluator). POST /equity { hole, board, opponents? } -> { win, tie, outs, pot_odds }. Frontend: a calculator screen with manual input AND camera-fill (reuse /hands/detect), showing win/tie %, outs, pot odds, and a teaching line ("9 outs, flush draw — you need 4:1"). Tests for a couple of known equities. Smoke test, commit (feat: equity calculator).
```

### Step 15 — Bad-beat meter
```
Read PokerNight_build_spec.md (§8 bad-beat meter, §5 hand_players.equity_by_street). Plan first.

When a hand is saved with known hole cards, compute each player's equity at flop and turn via the equity library and store in hand_players.equity_by_street. Display a "bad-beat meter" on the hand view ("you were 91% on the turn and lost"), made to look shareable. Smoke test, commit (feat: bad-beat meter).
```

---

# Phase 4 — Tournament (parallelizable)

### Step 16 — Blind structures + clock
```
Read PokerNight_build_spec.md (§5 blind_structures, §9). This phase can be built anytime. Plan first.

Backend: blind_structures table (migration) + CRUD (auth'd, group-scoped). Frontend: a blind-structure editor (levels: small/big blind, ante, duration, break rows) and a full-screen tournament clock the host props against the chips — current level + blinds, time remaining, next-level preview, audible + break alerts, pause/resume/skip. The clock runs entirely on-device. Smoke test, commit (feat: tournament clock).
```

### Step 17 — Payout calculator
```
Read PokerNight_build_spec.md (§9, §10 Payouts). Plan first.

A payout calculator: inputs prize pool + number of paid places -> splits, with editable defaults (1:100; 2:65/35; 3:50/30/20; 4:40/30/20/10), enforcing sum=100% and exact rounding (remainder to first place). Pure client-side is fine. Smoke test, commit (feat: payout calculator).
```
