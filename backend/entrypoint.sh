#!/bin/sh
# usage: entrypoint.sh [migrate|serve]   (no argument does both, in that order)
set -e

if [ "$1" != "serve" ]; then
  echo "[entrypoint] applying database migrations..."
  # "heads" (plural): features merged in any order each bring their own migration.
  alembic upgrade heads
fi
if [ "$1" = "migrate" ]; then
  exit 0
fi

# Bind the platform-provided port when set (Render), else 8000 (compose/dev).
PORT="${PORT:-8000}"
# --reload is a dev convenience; production runs without it.
if [ "$ENVIRONMENT" = "production" ]; then
  # The app logs requests itself. On a stop signal, finish those in progress first.
  exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT" \
    --no-access-log --timeout-graceful-shutdown 25
else
  echo "[entrypoint] starting API (dev, auto-reload) on :$PORT..."
  exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --reload
fi
