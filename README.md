# PokerNight

The operating system for a recurring home poker game — run the night, settle up
in seconds, and keep the lifetime bragging rights. Card recognition (via the
existing **PokerVision** service) is one feature; the spine is the money ledger.

> Full product spec: [`PokerNight_build_spec.md`](./PokerNight_build_spec.md) ·
> build playbook: [`PokerNight_claude_code_prompts.md`](./PokerNight_claude_code_prompts.md)

## Status

**Phase 1 — the Ledger (in progress).** The money spine is built end-to-end: a
group can run a full cash night, self-report buy-ins and cash-outs, get blocked
on a miscount, settle up with minimal who-pays-whom transfers, and see the
lifetime leaderboard with head-to-head records.

Shipped so far:

- **Auth** — Auth.js v5 (Credentials + JWT) on the web, a dedicated `API_JWT_SECRET`
  (HS256) verified by the backend; protected `/app`, public landing + login/signup.
- **Guest winner identifier** — a public, no-signup `/winner` route that runs the
  PokerVision pipeline and nudges sign-up (the conversion hook).
- **Groups & membership** — create, join by invite code, group dashboard, host
  controls, host-managed **guest players**.
- **Cash sessions** — live session screen with self-reported buy-ins / rebuys /
  cash-out, derived per-player net, and a live balance indicator.
- **Session lifecycle** — confirm, host close, and a **balance check** that blocks
  a close when cash-outs don't equal buy-ins (with a per-player breakdown and an
  explicit host override).
- **Settlement** — on close, the minimal set of transfers is computed (greedy debt
  simplification) and shown on a who-pays-whom screen with payment deep-links and
  mark-as-paid.
- **Leaderboard & head-to-head** — a group-scoped, all-time / this-year / this-month
  leaderboard (net profit, biggest night, win rate, sessions, buy-in volume, most
  rebuys, current streak), a per-member stats screen, and a head-to-head comparator
  ("you've taken ₪230 off Mike this year").

Up next: the personal **bankroll tracker** (Phase 1B) and the social **feed**
(Phase 2). See [`PokerNight_build_spec.md`](./PokerNight_build_spec.md) §13 for the
full build order.

## Architecture

A monorepo with two apps. The card detector is **not** in here — it's the
separate PokerVision service this app will call over HTTP in Phase 3.

```
pokernight/
├── backend/   FastAPI · SQLAlchemy 2.0 · Alembic · Postgres   (the API + DB)
├── web/       Next.js (App Router) · TypeScript · Tailwind     (the UI)
└── docker-compose.yml   postgres + api + web
```

- **Money is stored as integer minor units** (agorot/cents) — never floats.
- Backend is stateless; all state lives in Postgres.
- Config comes from the environment (strict CORS, never `*`).

## Quick start (Docker)

Requires **Docker Desktop** running.

```bash
docker compose up --build
```

Then:
- Web → http://localhost:3000
- API → http://localhost:8000  (docs at `/docs`)
- Health → http://localhost:8000/health → `{"status":"ok","database":"connected"}`

The `api` service waits for Postgres to be healthy, runs Alembic migrations, then
starts. Stop with `docker compose down` (add `-v` to also drop the database).

## Local dev (without Docker)

```bash
# Backend (Python 3.11)
cd backend
python -m venv .venv && source .venv/Scripts/activate   # Windows Git Bash
pip install -r requirements.txt
# point DATABASE_URL at a local Postgres, then:
alembic upgrade heads
uvicorn app.main:app --reload

# Frontend (Node 22)
cd web
npm install
npm run dev
```

Copy [`.env.example`](./.env.example) to `.env` and adjust as needed.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | backend | SQLAlchemy/psycopg Postgres URL |
| `API_JWT_SECRET` | backend | HS256 secret for the API JWT (set in P1) |
| `CORS_ORIGINS` | backend | Comma-separated allowed origins (never `*`) |
| `NEXT_PUBLIC_API_URL` | web | Base URL the frontend calls the API at |
