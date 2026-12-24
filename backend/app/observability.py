"""One log line and one set of metrics for every request.

In production the logs are JSON, one object per line on stdout, ready for
`kubectl logs` or a log collector. Metrics are served on their own port
(METRICS_PORT), so nothing that faces the internet ever exposes them.
"""
import json
import logging
import logging.config
import re
import time
import uuid
from contextvars import ContextVar
from datetime import UTC, datetime

from prometheus_client import Counter, Histogram
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

log = logging.getLogger("app.requests")

REQUESTS = Counter(
    "http_requests_total", "Requests answered", ["method", "route", "status"]
)
DURATION = Histogram(
    "http_request_duration_seconds", "Time to answer a request", ["method", "route"]
)

# Kubernetes asks these every few seconds, which would bury everything else.
QUIET = {"/livez", "/readyz", "/health"}

_request_id: ContextVar[str | None] = ContextVar("request_id", default=None)


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry = {
            "time": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": _request_id.get(),
            **getattr(record, "fields", {}),
        }
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, ensure_ascii=False)


def configure_logging(as_json: bool) -> None:
    logging.config.dictConfig(
        {
            "version": 1,
            "disable_existing_loggers": False,
            "formatters": {
                "json": {"()": JsonFormatter},
                "text": {"format": "%(levelname)s %(name)s: %(message)s"},
            },
            "handlers": {
                "stdout": {
                    "class": "logging.StreamHandler",
                    "stream": "ext://sys.stdout",
                    "formatter": "json" if as_json else "text",
                }
            },
            "root": {"handlers": ["stdout"], "level": "INFO"},
            "loggers": {
                # Uvicorn brings its own handlers; send its messages through ours.
                "uvicorn": {"handlers": [], "propagate": True},
                "uvicorn.error": {"handlers": [], "propagate": True},
                # Every call to PokerVision, already covered by the request's own line.
                "httpx": {"level": "WARNING"},
            },
        }
    )


class RequestLog:
    """ASGI middleware: give the request an id, then log and measure the answer."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = _id_from(Headers(scope=scope).get("x-request-id"))
        _request_id.set(request_id)
        started = time.perf_counter()
        status = None

        async def send_with_id(message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                MutableHeaders(scope=message)["X-Request-ID"] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception:
            log.exception("Unhandled error")
            if status is None:
                answer = JSONResponse({"detail": "Something went wrong on our side."}, 500)
                await answer(scope, receive, send_with_id)
        finally:
            _record(scope, status or 500, time.perf_counter() - started)


def _id_from(header: str | None) -> str:
    """Keep the gateway's id, unless it could forge or flood the log."""
    if header and re.fullmatch(r"[\w-]{8,64}", header):
        return header
    return uuid.uuid4().hex


def _record(scope, status: int, seconds: float) -> None:
    # The route, not the address: ids and invite codes stay out of logs and metrics.
    route = getattr(scope.get("route"), "path", "unmatched")
    if route in QUIET:
        return
    method = scope["method"]
    REQUESTS.labels(method, route, status).inc()
    DURATION.labels(method, route).observe(seconds)
    log.info(
        "%s %s %s",
        method,
        route,
        status,
        extra={
            "fields": {
                "method": method,
                "route": route,
                "status": status,
                "duration_ms": round(seconds * 1000, 1),
            }
        },
    )
