"""PokerNight API — application entrypoint.

Phase 0 is just the running shell: a /health check wired to Postgres and strict
CORS. Features (auth, groups, sessions, ...) arrive in later phases per
PokerNight_build_spec.md.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import (
    account,
    auth,
    expenses,
    feed,
    game_nights,
    groups,
    hands,
    health,
    invites,
    leaderboard,
    me,
    odds,
    public,
    recap,
    sessions,
    tournaments,
)

app = FastAPI(title="PokerNight API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(account.router)
app.include_router(public.router)
app.include_router(invites.router)
app.include_router(groups.router)
app.include_router(game_nights.router)
app.include_router(sessions.router)
app.include_router(expenses.router)
app.include_router(leaderboard.router)
app.include_router(tournaments.router)
app.include_router(me.router)
app.include_router(recap.router)
app.include_router(hands.router)
app.include_router(odds.router)
app.include_router(feed.router)


@app.get("/")
def root() -> dict:
    return {"app": "PokerNight API", "version": app.version, "docs": "/docs"}
