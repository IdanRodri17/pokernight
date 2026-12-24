#!/bin/sh
set -e

echo "[entrypoint] applying database migrations..."
# "heads" (plural): features merged in any order each bring their own migration.
alembic upgrade heads

# Bind the platform-provided port when set (Render), else 8000 (compose/dev).
PORT="${PORT:-8000}"
# --reload is a dev convenience; production runs without it.
if [ "$ENVIRONMENT" = "production" ]; then
  echo "[entrypoint] starting API (production) on :$PORT..."
  exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT"
else
  echo "[entrypoint] starting API (dev, auto-reload) on :$PORT..."
  exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --reload
fi
