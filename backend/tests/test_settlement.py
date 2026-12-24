"""The greedy debt-simplification algorithm: a balanced net set collapses to a
minimal transfer set where every player nets to zero."""
from app.services.settlement import simplify_debts


def test_six_player_set_settles_everyone_to_zero():
    nets = [
        ("a", 30000),
        ("b", -10000),
        ("c", 20000),
        ("d", -25000),
        ("e", -5000),
        ("f", -10000),
    ]
    assert sum(n for _, n in nets) == 0  # balanced

    transfers = simplify_debts(nets)

    balance = {u: n for u, n in nets}
    for from_u, to_u, amount in transfers:
        assert amount > 0
        balance[from_u] += amount  # debtor pays down what they owe
        balance[to_u] -= amount  # creditor is paid back
    assert all(v == 0 for v in balance.values())
    # greedy never needs more than n-1 transfers
    assert len(transfers) <= len(nets) - 1


def test_simple_two_party():
    transfers = simplify_debts([("loser", -5000), ("winner", 5000)])
    assert transfers == [("loser", "winner", 5000)]


def test_no_transfers_when_all_even():
    assert simplify_debts([("a", 0), ("b", 0)]) == []


def test_equal_results_always_give_the_same_payments():
    nets = [("dana", -50), ("omer", -50), ("noa", 50), ("idan", 50)]
    assert simplify_debts(nets) == simplify_debts(nets[::-1])
