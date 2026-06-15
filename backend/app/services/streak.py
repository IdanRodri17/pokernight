"""Streak — the run of same-sign net results from a player's most recent game.

Pure logic (no DB), mirroring services/settlement.py. The caller orders a
player's per-session nets newest-first (by played_on, then created_at); this
counts how many consecutive games from the latest share the same sign. A
break-even night (net == 0) ends the streak. Money is integer minor units.
"""


def current_streak(nets_newest_first: list[int]) -> int:
    """Signed streak counted backwards from the most recent game.

    Returns +N for N consecutive winning nights (net > 0), -N for N consecutive
    losing nights (net < 0), and 0 when there are no games or the latest night
    broke even. Per the spec: a run of >= 3 is a "heater" (+) or "cooler" (-).
    Example: [50, 10, -20] -> 2 (a two-game heater, broken by the older loss).
    """
    streak = 0
    sign = 0
    for net in nets_newest_first:
        s = 1 if net > 0 else -1 if net < 0 else 0
        if s == 0 or (sign != 0 and s != sign):
            break
        sign = s
        streak += 1
    return sign * streak
