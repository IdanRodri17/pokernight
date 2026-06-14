# PokerNight

The operating system for a recurring home poker game — run the night, settle up
in seconds, and keep the lifetime bragging rights. Card recognition (via the
existing **PokerVision** service) is one feature; the spine is the money ledger.

> Full product spec: [`PokerNight_build_spec.md`](./PokerNight_build_spec.md) ·
> build playbook: [`PokerNight_claude_code_prompts.md`](./PokerNight_claude_code_prompts.md)

## Status

**Phase 0 — scaffold.** A clean running shell: FastAPI + Postgres + Alembic
backend, Next.js + TypeScript + Tailwind frontend, wired together with Docker
Compose. No features yet — auth lands next (Phase 1).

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
alembic upgrade head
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
