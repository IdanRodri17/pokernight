# PokerNight

[![CI](https://github.com/IdanRodri17/pokernight/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/IdanRodri17/pokernight/actions/workflows/ci.yml)
[![CodeQL](https://github.com/IdanRodri17/pokernight/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/IdanRodri17/pokernight/actions/workflows/codeql.yml)

PokerNight runs a home poker game. It keeps track of who bought in for how much, works
out who pays whom at the end, and remembers who has really been winning all year.

Built by [Idan Rodrigez](https://www.linkedin.com/in/idanrodrigez/).

![The home screen, a night, who pays whom, and a hand that was lost from far ahead](docs/screenshots/app.jpg)

![A table with its next game, the tournament clock, a year in review and the odds calculator](docs/screenshots/app-more.jpg)

## What it does

**Before the game**
- Plan the next evening, see who's in, and put it in everybody's calendar.
- Invite friends with a link or a QR code. Without an account they can play as guests.

**At the table**
- Everybody enters their own buy-ins and chips on their own phone.
- Pizza, drinks and the room are split along with the poker.
- A tournament has a clock, blinds that fit the evening, breaks and prizes.
- Tap in the cards or photograph them, and the app says who won: Hold'em, and Omaha with
  4, 5 or 6 cards.
- See how likely everybody is to win, and whether a call is worth its price.

**Afterwards**
- Who pays whom, with at most one payment fewer than there are players, ready to send on
  WhatsApp.
- The table hears who won, and can react and comment.
- Standings, streaks and head-to-head for every table.
- Your own bankroll over all tables and games played elsewhere, as a graph and as a CSV
  file, and a year in review to share.

It's a web app that installs on a phone like any other app. You can download everything it
knows about you, or delete your account, at any time.

**To see it without signing up**, tap "Look around first" on the home page. You get a table
of your own with a year of poker behind it and a night that is still running.

![The home page with its two buttons, the demo that opens, its running night and its hands](docs/screenshots/demo.jpg)

## How it's built

```mermaid
flowchart TB
    phone["Phone or laptop"] --> gateway["Gateway with https<br/>Caddy or Kubernetes"]
    gateway -->|"/"| web["web<br/>Next.js 16, React 19"]
    gateway -->|"/backend"| api["api<br/>FastAPI, SQLAlchemy 2"]
    web -->|checks the password| api
    api --> db[("Postgres 16")]
    api --> pictures[("Pictures of hands")]
    api --> vision["PokerVision<br/>a separate service that reads photos of cards"]
```

| Folder | What's in it |
|---|---|
| `backend/` | The API. The rules of the game (settling up, odds, streaks, bankroll) are in `app/services`, away from the web and mostly from the database, so they are easy to test. |
| `web/` | The app. Screens are in `app`, what they share is in `lib`, browser tests are in `e2e`. |
| `docs/` | How to run it on Kubernetes, and the pictures above. |
| `video/` | The promo videos, made with Remotion from the app's own components: `npm ci`, then `npm run render` (60 s) or `npm run render:short` (30 s). |

## Decisions

- **Money is whole cents or agorot.** Never a floating-point number, so nothing gets lost
  in rounding.
- **Results are worked out, not stored.** The database keeps buy-ins and cash-outs.
  Results, standings and streaks come from those every time, so they can't contradict
  each other.
- **Buying the pizza never makes you a winner.** Shared costs join the payments, but
  standings and bankroll count the poker alone.
- **The cards decide who won, not the photo.** PokerVision only reads the cards. The winner
  comes from a [tested library](https://github.com/HenryRLee/PokerHandEvaluator), so
  correcting a card also corrects the winner.
- **Odds are exact when they can be.** With few cards missing, the API counts every way the
  board can end. Otherwise it deals up to 30,000 random boards and says how far off the
  answer can be.
- **Outsiders get "not found", never "forbidden".** Nobody can find out which tables,
  nights or hands exist.
- **No tap fails silently.** Poker happens on phones with bad reception. Every screen says
  what went wrong and lets you try again, and what you typed is still there.
- **Hebrew names are tested.** Inside an English sentence they can turn "Dana pays דניאל"
  around, and then the wrong person pays.
- **Leaving doesn't rewrite the past.** Delete your account and your friends keep their
  results; you become "Deleted player" in them.
- **Every visitor gets their own demo.** Nobody can spoil it for the next one. It can't
  join real tables, and the first demo that starts after 24 hours deletes it, so there is
  no extra job to run.
- **Any number of copies of the API can run.** They share nothing but Postgres. When
  several start at once, one migrates the database and the others wait.

## Checks

Every pull request has to pass these:

| Check | What it does |
|---|---|
| API | Ruff, then the tests. It fails under 90% coverage. |
| Migrations | Upgrades an empty Postgres, compares it with the models, rolls everything back and applies it again. |
| Web | Types, ESLint, unit tests and a production build. |
| Browser | Playwright uses the app on a phone-sized screen: whole nights, a tournament, invitations, a lost connection and more. |
| Production | Builds both images, starts them behind the gateway and plays a night through https. |
| CodeQL | Looks for security holes in the Python, the TypeScript and the workflows. |

What passes on `main` is published as images for Intel and ARM. Dependabot proposes
updates once a month.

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

An empty app says little. This makes a table with a year of nights. It asks you to
choose a password, and prints the email to log in with:

```bash
cd backend
python -m app.demo
```

With Docker it is `docker compose exec api python -m app.demo`.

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

One test forgets its password and reads the email. For that, start the API with
`SMTP_HOST=localhost`, `SMTP_PORT=1025` and `MAIL_FROM=noreply@example.com`, and the tests
with `E2E_SMTP_PORT=1025`. Otherwise the test is skipped, and the API writes its emails to
the log.

## More

- [`DEPLOY.md`](./DEPLOY.md): how to run it on Render or on your own server
- [`docs/kubernetes.md`](./docs/kubernetes.md): what it needs from a Kubernetes cluster,
  as a practice plan for the CKA exam
- [`SKILL.md`](./.claude/skills/pokernight-design/SKILL.md): the rules behind the design
- [`PokerNight_build_spec.md`](./PokerNight_build_spec.md): the plan the app is built from
- [`PokerNight_claude_code_prompts.md`](./PokerNight_claude_code_prompts.md): the steps it
  was built in
