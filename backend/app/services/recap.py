"""A player's year in numbers — pure logic, no DB."""
import uuid
from collections import Counter
from dataclasses import dataclass, field

from app.services.bankroll import BankrollResult


@dataclass
class Month:
    net: int = 0
    games: int = 0


@dataclass
class Recap:
    year: int
    games: int = 0
    wins: int = 0
    net: int = 0
    best_run: int = 0  # most winning games in a row
    best_night: BankrollResult | None = None  # None if no game was won
    usual_table: tuple[uuid.UUID | None, str] | None = None  # the group, and its name
    months: list[Month] = field(default_factory=lambda: [Month() for _ in range(12)])


def build_recap(results: list[BankrollResult], year: int) -> Recap:
    """`results` in one currency, from any year and in any order."""
    recap = Recap(year)
    tables = Counter()
    run = 0
    for r in sorted((r for r in results if r.played_on.year == year), key=lambda r: r.played_on):
        won = r.net > 0
        recap.games += 1
        recap.wins += won
        recap.net += r.net
        run = run + 1 if won else 0
        recap.best_run = max(recap.best_run, run)
        if won and (recap.best_night is None or r.net > recap.best_night.net):
            recap.best_night = r
        tables[r.group_id, r.table] += 1
        month = recap.months[r.played_on.month - 1]
        month.net += r.net
        month.games += 1
    if tables:
        recap.usual_table = tables.most_common(1)[0][0]
    return recap
