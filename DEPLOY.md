# Deploying PokerNight (production)

PokerNight ships as a single Docker Compose stack behind a Caddy reverse proxy
that terminates HTTPS and serves everything on one domain:

- `https://your-domain/` → the Next.js web app
- `https://your-domain/api/*` → the FastAPI backend (the `/api` prefix is stripped)

Because the browser uses one origin, there's no CORS to configure. The card
detector (PokerVision) is a separate hosted service called over HTTPS — nothing
to deploy for it.

## Prerequisites

1. A Linux server (VPS) with **Docker + Docker Compose** installed and ports
   **80 and 443** open to the internet.
2. A **domain** with a DNS **A record** pointing at the server's public IP
   (e.g. `pokernight.example.com → 203.0.113.10`). Wait for DNS to propagate
   before the first start, or Let's Encrypt can't issue the certificate.

## Steps

```bash
# 1. Get the code onto the server
git clone https://github.com/IdanRodri17/pokernight.git
cd pokernight

# 2. Create the production env file from the template
cp .env.prod.example .env.prod

# 3. Fill it in. Generate two strong secrets:
openssl rand -hex 32   # use for API_JWT_SECRET
openssl rand -hex 32   # use for AUTH_SECRET
# then edit .env.prod and set DOMAIN, ACME_EMAIL, POSTGRES_PASSWORD,
# API_JWT_SECRET, AUTH_SECRET.   (.env.prod is gitignored — never commit it.)

# 4. Build and start
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Caddy automatically obtains and renews the TLS certificate on first run. After a
minute, open `https://your-domain` — sign up and you're live.

> Migrations run automatically: the API container runs `alembic upgrade head` on
> every start (see `backend/entrypoint.sh`).

## Operating it

**Logs**
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f
```

**Update to a new version**
```bash
git pull
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

**Back up** (the only stateful pieces are the Postgres DB and the media volume)
```bash
# Database
docker compose --env-file .env.prod -f docker-compose.prod.yml exec postgres \
  pg_dump -U pokernight pokernight > backup-$(date +%F).sql
# Hand-card images live in the `pokernight-prod_media` Docker volume.
```

**Stop**
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml down
```

## Notes & gotchas

- **Secrets are enforced.** In production the API refuses to start with a weak or
  default `API_JWT_SECRET` (< 32 chars or containing "change-me"). Use real
  `openssl`-generated values.
- **First card read is slow.** The PokerVision Space cold-starts (~30s) after
  idle; subsequent reads are fast. This is expected, not a deploy problem.
- **Changing the domain** means rebuilding `web` (the API URL is baked into the
  browser bundle at build time): update `DOMAIN` in `.env.prod` and re-run the
  `up -d --build` command.
- **Firewall**: only 80/443 need to be public. Postgres, the API, and the web
  server are reachable only inside the Docker network.

## Mobile app stores (later)

Once this is live over HTTPS, the PWA can be wrapped for the stores — see the
plan in the project notes (Google Play via a TWA with PWABuilder/Bubblewrap;
iOS via PWABuilder or Capacitor). Classify the app as utility/social, not
gambling (it tracks and settles home games; no real-money wagering).
