#!/bin/sh
set -e

echo "[entrypoint] applying database migrations..."
alembic upgrade head

# --reload is a dev convenience; production runs without it.
if [ "$ENVIRONMENT" = "production" ]; then
  echo "[entrypoint] starting API (production) on :8000..."
  exec uvicorn app.main:app --host 0.0.0.0 --port 8000
else
  echo "[entrypoint] starting API (dev, auto-reload) on :8000..."
  exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
fi
