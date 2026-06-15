"""Unit tests for the pure streak counter (no DB / HTTP) — mirrors test_settlement."""
from app.services.streak import current_streak


def test_no_games():
    assert current_streak([]) == 0


def test_single_win():
    assert current_streak([100]) == 1


def test_single_loss():
    assert current_streak([-100]) == -1


def test_winning_run():
    # newest-first; all positive -> a three-game heater
    assert current_streak([50, 10, 20]) == 3


def test_losing_run():
    assert current_streak([-50, -10]) == -2


def test_run_breaks_on_sign_flip():
    # two recent wins, then an older loss stops the count
    assert current_streak([50, 10, -20, 30]) == 2


def test_latest_breakeven_is_no_streak():
    # a break-even most-recent night ends the streak entirely
    assert current_streak([0, 100, 100]) == 0


def test_breakeven_in_middle_stops_the_run():
    assert current_streak([50, 0, 50]) == 1


def test_loss_after_wins_counts_only_the_loss():
    assert current_streak([-5, 100, 100]) == -1
