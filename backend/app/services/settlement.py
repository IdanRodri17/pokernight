"""Debt simplification — turn each player's net into a minimal set of transfers.

Greedy: sort debtors and creditors by amount descending, repeatedly match the
largest debtor against the largest creditor. Produces at most n-1 transfers and,
for a balanced session (sum of nets == 0), settles everyone to zero. All amounts
are integer minor units, so cents always reconcile.
"""
import uuid


def simplify_debts(
    nets: list[tuple[uuid.UUID, int]],
) -> list[tuple[uuid.UUID, uuid.UUID, int]]:
    """nets: (user_id, net_minor_units). Returns (from_user, to_user, amount)."""
    creditors = [[u, n] for u, n in nets if n > 0]  # owed money
    debtors = [[u, -n] for u, n in nets if n < 0]  # owe money (positive amounts)
    # The id decides between equal amounts, so the same night always gives the same payments.
    creditors.sort(key=lambda x: (-x[1], x[0]))
    debtors.sort(key=lambda x: (-x[1], x[0]))

    transfers: list[tuple[uuid.UUID, uuid.UUID, int]] = []
    i = j = 0
    while i < len(debtors) and j < len(creditors):
        debtor = debtors[i]
        creditor = creditors[j]
        pay = min(debtor[1], creditor[1])
        if pay > 0:
            transfers.append((debtor[0], creditor[0], pay))
        debtor[1] -= pay
        creditor[1] -= pay
        if debtor[1] == 0:
            i += 1
        if creditor[1] == 0:
            j += 1
    return transfers
