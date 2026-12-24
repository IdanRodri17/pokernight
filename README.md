# PokerNight

[![CI](https://github.com/IdanRodri17/pokernight/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/IdanRodri17/pokernight/actions/workflows/ci.yml)
[![CodeQL](https://github.com/IdanRodri17/pokernight/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/IdanRodri17/pokernight/actions/workflows/codeql.yml)

PokerNight runs a home poker game. It keeps track of who bought in for how much, works
out who pays whom at the end, and remembers who has really been winning all year.

Built by [Idan Rodrigez](https://www.linkedin.com/in/idanrodrigez/).

## What it does

- **The night.** Everybody enters their own buy-ins and chips on their own phone. Friends
  without an account play as guests.
- **Settling up.** A night closes when the money adds up, or when the host closes it
  anyway. Then the app works out who pays whom, with at most one payment fewer than there
  are players.
- **Standings.** Profit, win rate, streaks and head-to-head for every table: this month,
  this year or since the first game.
- **Your bankroll.** Results from all your tables and from games you played elsewhere, as
  a graph and as a CSV file.
- **Hands.** Photograph the cards. The app reads them, says who won, and draws a picture
  to share. `/winner` does the same for people without an account.

It's a web app that installs on a phone like any other app.

## How it's built

```mermaid
flowchart TB
    browser["Browser"] -->|pages and login| web["web<br/>Next.js 16, React 19"]
    browser -->|data| api["api<br/>FastAPI, SQLAlchemy 2"]
    web -->|checks the password| api
    api --> db[("Postgres 16")]
    api --> pictures[("Pictures of hands")]
    api --> vision["PokerVision<br/>a separate service that reads photos of cards"]
```

| Folder | What's in it |
|---|---|
| `backend/` | The API. The rules of the game (settling up, streaks, bankroll) are in `app/services`, away from the web and mostly from the database, so they are easy to test. |
| `web/` | The app. Screens are in `app`, what they share is in `lib`, browser tests are in `e2e`. |
| `video/` | The promo video, made with Remotion. |

## Decisions

- **Money is whole cents or agorot.** Never a floating-point number, so nothing gets lost
  in rounding.
- **Results are worked out, not stored.** The database keeps buy-ins and cash-outs.
  Results, standings and streaks come from those every time, so they can't contradict
  each other.
- **Outsiders get "not found", never "forbidden".** Nobody can find out which tables,
  nights or hands exist.
- **No tap fails silently.** Poker happens on phones with bad reception. Every screen says
  what went wrong and lets you try again, and what you typed is still there.
- **Hebrew names are tested.** Inside an English sentence they can turn "Dana pays דניאל"
  around, and then the wrong person pays.

## Checks

Every pull request has to pass these:

| Check | What it does |
|---|---|
| API | Ruff, then the tests. It fails under 90% coverage. |
| Migrations | Upgrades an empty Postgres, compares it with the models, rolls everything back and applies it again. |
| Web | Types, ESLint, unit tests and a production build. |
| Browser | Playwright plays a whole night on a phone-sized screen, from signing up to the last payment. |
| CodeQL | Looks for security holes in the Python, the TypeScript and the workflows. |

Dependabot proposes updates once a week.

## Run it

With Docker:

```bash
docker compose up --build
```

The app is at http://localhost:3000 and the documentation of the API at
http://localhost:8000/docs.

To run the app itself without Docker you need Python 3.11, Node 22 and a Postgres. The
settings in [`.env.example`](./.env.example) fit the one from `docker compose up -d postgres`.

```bash
cd backend
cp ../.env.example .env
pip install -r requirements-dev.txt
alembic upgrade heads
uvicorn app.main:app --reload
```

```bash
cd web
cp ../.env.example .env.local
npm install
npm run dev
```

## Tests

```bash
cd backend && ruff check . && pytest -n auto
cd web && npm run typecheck && npm run lint && npm test
```

The browser tests play against an app that is already running. `next dev` is too slow for
them, because it builds every page on its first visit. So start the API as above, and the
web app like this:

```bash
cd web
npm run build
npm start
```

`npm start` warns about "standalone". That only matters for the Docker image. Then, in
another terminal:

```bash
cd web
npx playwright install chromium
npm run test:e2e
```

## More

- [`DEPLOY.md`](./DEPLOY.md): how to run it on Render or on your own server
- [`PokerNight_build_spec.md`](./PokerNight_build_spec.md): the plan the app is built from
- [`PokerNight_claude_code_prompts.md`](./PokerNight_claude_code_prompts.md): the steps it
  was built in
