"""Health checks.

/livez answers "is this process alive?" and never touches the database: restarting
the API can't fix a database that is down. /readyz answers "can it serve requests?"
and does. /health is the older name of /readyz.
"""
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db

router = APIRouter(tags=["health"])


@router.get("/livez")
def live() -> dict:
    return {"status": "ok"}


@router.get("/readyz")
@router.get("/health", include_in_schema=False)
def ready(db: Session = Depends(get_db)) -> JSONResponse:
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    body = {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
    }
    return JSONResponse(body, status_code=200 if db_ok else 503)
