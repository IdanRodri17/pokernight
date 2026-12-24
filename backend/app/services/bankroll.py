"""Personal bankroll aggregation (Phase 1B.2) — pure logic, no DB.

The router fetches a user's results from the two disjoint sources (manual
`personal_entries` + their net from each closed group session) as plain
`BankrollResult` rows; this module folds them into the dashboard payload.
Money is integer minor units throughout; division happens only for the derived
win-rate / hourly-rate / hours, computed once here. Mirrors services/settlement
and services/streak in staying free of SQLAlchemy and FastAPI.
"""
import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date

SOURCE_MANUAL = "manual"
SOURCE_GROUP = "group"


@dataclass
class BankrollResult:
    """One played game from either source (a manual entry or a group session)."""

    played_on: date
    location: str
    net: int  # minor units
    source: str  # SOURCE_MANUAL | SOURCE_GROUP
    ref_id: uuid.UUID  # personal_entry id or session id (for navigation)
    duration_min: int | None = None  # only manual entries carry duration
    currency: str = "ILS"
    title: str | None = None  # a group night can have its own name
    group_id: uuid.UUID | None = None
    table: str = ""  # who they played with: the group, or the place of a manual entry


@dataclass
class LocationStat:
    location: str
    net: int
    count: int


@dataclass
class SeriesPoint:
    played_on: date
    cumulative_net: int


@dataclass
class BankrollStats:
    total_net: int = 0
    sessions_count: int = 0
    win_rate: float | None = None  # wins / sessions_count, 0..1
    avg_session: int | None = None  # mean net per game, minor units
    biggest_win: int | None = None  # best winning night (None if never won)
    biggest_loss: int | None = None  # worst losing night, negative (None if never lost)
    hours: float | None = None  # total hours across timed games (None if untimed)
    hourly_rate: int | None = None  # net per hour over timed games, minor units
    by_location: list[LocationStat] = field(default_factory=list)
    series: list[SeriesPoint] = field(default_factory=list)
    timeline: list[BankrollResult] = field(default_factory=list)  # newest first


def aggregate(results: list[BankrollResult]) -> BankrollStats:
    """Fold the combined (manual + group) results into the dashboard stats."""
    n = len(results)
    if n == 0:
        return BankrollStats()

    nets = [r.net for r in results]
    total = sum(nets)
    wins = [x for x in nets if x > 0]
    losses = [x for x in nets if x < 0]

    # hours / hourly-rate use only the timed (duration_min) subset — group
    # sessions have no duration, so this is effectively the manual timed games.
    timed = [r for r in results if r.duration_min]
    total_min = sum(r.duration_min for r in timed)
    hours = round(total_min / 60, 2) if total_min else None
    hourly_rate = (
        round(sum(r.net for r in timed) / (total_min / 60)) if total_min else None
    )

    loc_net: dict[str, int] = defaultdict(int)
    loc_count: dict[str, int] = defaultdict(int)
    for r in results:
        loc_net[r.location] += r.net
        loc_count[r.location] += 1
    by_location = sorted(
        (LocationStat(loc, loc_net[loc], loc_count[loc]) for loc in loc_net),
        key=lambda s: (-s.net, s.location.lower()),
    )

    # cumulative profit per distinct date, oldest -> newest (the bankroll curve)
    per_date: dict[date, int] = defaultdict(int)
    for r in results:
        per_date[r.played_on] += r.net
    cumulative = 0
    series: list[SeriesPoint] = []
    for d in sorted(per_date):
        cumulative += per_date[d]
        series.append(SeriesPoint(d, cumulative))

    timeline = sorted(results, key=lambda r: r.played_on, reverse=True)

    return BankrollStats(
        total_net=total,
        sessions_count=n,
        win_rate=round(len(wins) / n, 4),
        avg_session=round(total / n),
        biggest_win=max(wins) if wins else None,
        biggest_loss=min(losses) if losses else None,
        hours=hours,
        hourly_rate=hourly_rate,
        by_location=by_location,
        series=series,
        timeline=timeline,
    )
