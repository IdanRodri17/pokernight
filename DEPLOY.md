# Deploying PokerNight (production)

Three supported paths:

- **Option A — Render** (managed, recommended for a beta): one `render.yaml`
  Blueprint provisions the api, web, and Postgres. No server to run.
- **Option B — Your own VPS** (cheapest, full control): the
  `docker-compose.prod.yml` + Caddy stack on a single box, one domain, no CORS.
- **Option C — Kubernetes**: the images from GitHub, in your own cluster. What the app
  needs and a step-by-step practice plan are in [docs/kubernetes.md](docs/kubernetes.md).

The card detector (PokerVision) is a separate hosted service called over HTTPS —
nothing to deploy for it either way.

---

## Option A — Render (managed)

Render runs the api and web as separate Docker services with their own URLs, plus
a managed Postgres. They talk cross-origin (the app already supports CORS).

**Free-tier reality:** services sleep after ~15 min idle (first request after that
cold-starts in ~30–60s), and the free Postgres is **deleted after 90 days** — fine
to evaluate, upgrade to paid when you're ready. Hand-card images are rendered from
the DB on demand, so the ephemeral free disk loses nothing (they re-render).

1. Push this repo to GitHub (done).
2. In Render: **New → Blueprint**, connect the repo. Render reads `render.yaml`
   and creates `pokernight-db`, `pokernight-api`, and `pokernight-web`.
   `API_JWT_SECRET` and `AUTH_SECRET` are generated automatically.
3. Wait for `pokernight-api` to go live, then copy its URL
   (e.g. `https://pokernight-api-ab12.onrender.com`).
4. Set the cross-service URLs (Render dashboard → each service → Environment):
   - On **pokernight-web**: `NEXT_PUBLIC_API_URL` and `API_INTERNAL_URL` =
     the **api** URL.
   - On **pokernight-api**: `CORS_ORIGINS` = the **web** URL
     (`https://pokernight-web-….onrender.com`).
5. Redeploy **pokernight-web** with **Manual Deploy → Clear build cache & deploy**
   (so the api URL gets baked into the browser bundle).
6. Open the web URL and sign up — you're live. Migrations ran automatically on the
   api's first boot.

To upgrade later (no more sleeping, persistent Postgres): bump the service/DB
`plan` in `render.yaml` (or the dashboard). To keep images across restarts then,
add a paid persistent disk to `pokernight-api` mounted at `/app/media`.

---

## Option B — Your own VPS (Docker Compose)

A single Docker Compose stack behind a Caddy reverse proxy that terminates HTTPS
and serves everything on one domain:

- `https://your-domain/` → the Next.js web app
- `https://your-domain/backend/*` → the FastAPI backend (`/api` belongs to the web app)

Because the browser uses one origin, there's no CORS to configure.

### Prerequisites

1. A Linux server (VPS) with **Docker + Docker Compose** installed and ports
   **80 and 443** open to the internet.
2. A **domain** with a DNS **A record** pointing at the server's public IP
   (e.g. `pokernight.example.com → 203.0.113.10`). Wait for DNS to propagate
   before the first start, or Let's Encrypt can't issue the certificate.

### Steps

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
# The mail server is optional: see "Emails for a forgotten password" below.

# 4. Build and start
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Caddy automatically obtains and renews the TLS certificate on first run. After a
minute, open `https://your-domain` — sign up and you're live.

> Migrations run automatically: the API container runs `alembic upgrade heads` on
> every start (see `backend/entrypoint.sh`).

### Emails for a forgotten password

"Forgot your password?" on the login page needs a mail server. Without one the link stays
hidden, and everything else works. Any SMTP server will do. With
[Resend](https://resend.com), which is free for 100 emails a day and 3,000 a month
(December 2026):

1. Create an account and add your domain. Resend shows you a few DNS records; add them
   where you manage the domain, and wait until the domain is verified.
2. Create an API key. One that may only send emails is enough.
3. In `.env.prod`, uncomment the `SMTP_…` lines and `MAIL_FROM`. The API key is the
   `SMTP_PASSWORD`, and `MAIL_FROM` is any address on that domain.
4. Run the `up -d` command again, and try it with your own account.

No email? Look for `Couldn't send the email` in the log of the API: it says why. If it
timed out, your host may block the usual mail ports. Resend also listens on 2465 and 2587.

On Render, set the same five settings on **pokernight-api**.

### Operating it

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
# People who delete their account are promised that backups forget them after 30 days.
find . -maxdepth 1 -name 'backup-*.sql' -mtime +30 -delete
# Hand-card images live in the `pokernight-prod_media` Docker volume.
```

**Stop**
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml down
```

### Notes & gotchas

- **Secrets are enforced.** In production the API refuses to start with a weak or
  default `API_JWT_SECRET` (< 32 chars or containing "change-me"). Use real
  `openssl`-generated values.
- **First card read is slow.** The PokerVision Space cold-starts (~30s) after
  idle; subsequent reads are fast. This is expected, not a deploy problem.
- **Changing the domain**: update `DOMAIN` in `.env.prod` and re-run the `up -d` command.
- **Limits.** In production the API allows 10 wrong passwords per account every 15
  minutes, and 30 sign-ups and 30 photos per address every hour. For a new
  password it takes 5 requests per account and 20 per address every hour. All of it is
  counted in memory, so a restart forgets it.
- **Logs** of the API are JSON, one line per request. The `X-Request-ID` header of an
  answer finds its line.
- **Firewall**: only 80/443 need to be public. Postgres, the API, and the web
  server are reachable only inside the Docker network.

## Mobile app stores

The deployed site is already an installable PWA, so wrapping for the stores is a
thin shell around it. **Classify the app as utility/social, not gambling** — it
tracks and settles home games; there is no real-money wagering in the app.

Privacy policy URL (both stores require one): `https://<web-domain>/privacy`.
Account deletion URL (Google Play asks for it under Data safety):
`https://<web-domain>/delete-account`. Both pages name `SUPPORT_EMAIL` from
`web/lib/contact.ts`: make it an address that you read.

### No-store install (works today, free)

Anyone can install PokerNight without a store:
- **Android (Chrome):** an "Install PokerNight" button appears on the home screen.
- **iOS (Safari):** Share → **Add to Home Screen** (we show a hint). Launches
  full-screen with the app icon.

### Android — Google Play (TWA via PWABuilder)

Needs a Google Play developer account ($25 one-time). You build from any OS.

1. [PWABuilder.com](https://www.pwabuilder.com) → enter the web URL → **Package
   For Stores → Android → Google Play**. Pick a permanent **Package ID** (e.g.
   `app.pokernight.twa`). Download the `.aab` + keystore.
2. Play Console → create app → **Internal testing** → upload the `.aab`; let
   Google enroll **Play App Signing**.
3. Copy the **SHA-256** fingerprint (App integrity → App signing).
4. Host `/.well-known/assetlinks.json` on the web origin with your Package ID +
   that SHA-256 (put the file in `web/public/.well-known/assetlinks.json` and
   deploy). This verifies the TWA (removes the URL bar).
5. Complete the listing (icon, screenshots, feature graphic 1024×500, content
   rating, Data safety, privacy URL) → roll out.

### iOS — App Store (needs a Mac + Apple Developer account)

Two hard prerequisites:
- **Apple Developer Program — $99/year** (with its own identity verification).
- **A Mac with Xcode** (or a cloud Mac / macOS CI like Codemagic). Building,
  signing, and uploading to App Store Connect is macOS-only — there is no
  Windows path. PWABuilder *generates* the iOS project from any OS, but the
  build/upload steps require a Mac.

1. [PWABuilder.com](https://www.pwabuilder.com) → enter the web URL → **Package
   For Stores → iOS** → download the Xcode project.
2. On a Mac: open in **Xcode**, set the bundle identifier + your signing team,
   build.
3. Upload to **App Store Connect** via Xcode or **Transporter**.
4. In App Store Connect: create the app, fill the listing (name, subtitle,
   description, keywords, per-device screenshots), the **App Privacy** data
   questionnaire, and the **privacy policy URL** → submit for review.
5. **Watch guideline 4.2 ("minimum functionality").** Apple sometimes rejects
   thin web wrappers. Our camera/PokerVision capture + full feature set help; if
   the WKWebView wrapper is rejected, rebuild the shell with **Capacitor** (adds
   native integration that reviews better) — still a Mac-only build.
