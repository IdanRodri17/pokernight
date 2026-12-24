"""PokerNight API — application entrypoint."""
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import start_http_server

from app.config import settings
from app.observability import RequestLog, configure_logging
from app.routers import (
    account,
    auth,
    demo,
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

configure_logging(as_json=not settings.is_dev)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    if settings.metrics_port:
        start_http_server(settings.metrics_port)
    yield


app = FastAPI(
    title="PokerNight API", version="0.1.0", root_path=settings.root_path, lifespan=lifespan
)

# The last one added runs first: errors get CORS headers too, or browsers hide them.
app.add_middleware(RequestLog)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(demo.router)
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
