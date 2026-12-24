"""Limits on what is worth abusing: guessing passwords, mass sign-ups, photo reading,
demo tables, emails to other people.

Counted in memory, so every replica of the API counts for itself: with three
replicas the real limit is up to three times higher. Off in dev, where the tests
create hundreds of accounts from one address.
"""
import logging
import time
from collections import Counter
from functools import lru_cache
from ipaddress import ip_address, ip_network
from threading import Lock

from fastapi import HTTPException, Request, status

from app.config import settings

log = logging.getLogger(__name__)


def visitor(request: Request) -> str | None:
    """The visitor's public address, or None when all we can see is a gateway's.

    Counting by a gateway's address would treat everyone on the internet as one
    person, and lock them all out together.
    """
    try:
        address = ip_address(request.client.host)
    except ValueError:  # not an address, e.g. a Unix socket
        address = None
    if address is None or not address.is_global:
        _warn_once()
        return None
    # One IPv6 visitor has a whole /64 of addresses to choose from.
    return str(address if address.version == 4 else ip_network(f"{address}/64", strict=False))


@lru_cache
def _warn_once() -> None:
    log.warning(
        "Can't see visitors' own addresses, so sign-ups, photos, demos and password emails "
        "are not limited by address. "
        "Check FORWARDED_ALLOW_IPS and the gateway (see docs/kubernetes.md)."
    )


class Limit:
    """At most `times` per `minutes` for each key, starting over every `minutes`."""

    def __init__(self, times: int, minutes: int) -> None:
        self.times = times
        self.seconds = minutes * 60
        self._window = -1
        self._counts: Counter[str] = Counter()
        self._lock = Lock()  # requests run on several threads

    def count(self, key: str | None) -> None:
        if key is not None:
            with self._lock:
                self._current()[key] += 1

    def check(self, key: str | None) -> None:
        """Refuse the request if the key has used up its turns. None is never refused."""
        if key is None or settings.is_dev:
            return
        with self._lock:
            used_up = self._current()[key] >= self.times
        if used_up:
            wait = self.seconds - int(time.time() % self.seconds)
            minutes = -(-wait // 60)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many attempts. Try again in {minutes} min.",
                headers={"Retry-After": str(wait)},
            )

    def forget(self, key: str) -> None:
        with self._lock:
            self._current().pop(key, None)

    def _current(self) -> Counter[str]:
        window = int(time.time() // self.seconds)
        if window != self._window:
            self._window, self._counts = window, Counter()
        return self._counts


# By account, not by address: logins reach the API through the web server, so they
# all come from the same one.
failed_logins = Limit(10, minutes=15)

# By visitor(). Friends at one table share the host's Wi-Fi, so leave room for them.
signups = Limit(30, minutes=60)
photos = Limit(30, minutes=60)
demos = Limit(30, minutes=60)

# Nobody should be able to fill somebody else's inbox.
reset_emails = Limit(5, minutes=60)  # by email address
reset_visitors = Limit(20, minutes=60)  # by visitor()
