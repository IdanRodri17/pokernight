"""Shared expenses: splitting, one set of payments, and keeping poker results clean."""
import random
import uuid
from collections import Counter

import pytest

from app.services.settle_up import split_evenly


def _signup(client, email, name):
    r = client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    )
    return r.json()


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


class Night:
    """An open night with a host, two members and a guest, addressed by name."""

    def __init__(self, client):
        self.client = client
        self.ids, self.headers = {}, {}
        for name in ("Idan", "Dana", "Omer", "Noa"):
            account = _signup(client, f"{name.lower()}@example.com", name)
            self.ids[name] = account["user"]["id"]
            self.headers[name] = _auth(account["access_token"])
        group = client.post(
            "/groups", json={"name": "Thursday"}, headers=self.headers["Idan"]
        ).json()
        self.group_id = group["id"]
        for name in ("Dana", "Omer"):
            client.post(
                "/groups/join",
                json={"invite_code": group["invite_code"]},
                headers=self.headers[name],
            )
        guest = client.post(
            f"/groups/{self.group_id}/members/guest",
            json={"display_name": "Moshe"},
            headers=self.headers["Idan"],
        ).json()
        self.ids["Moshe"] = guest["user_id"]
        self.new_session()

    def new_session(self):
        self.id = self.client.post(
            f"/groups/{self.group_id}/sessions",
            json={"played_on": "2026-12-24"},
            headers=self.headers["Idan"],
        ).json()["id"]

    def result(self, name, bought, cashed_out):
        for method, path, amount in (
            ("POST", "buyins", bought),
            ("PUT", "cashout", cashed_out),
        ):
            r = self.client.request(
                method,
                f"/sessions/{self.id}/{path}",
                json={"amount": amount, "user_id": self.ids[name]},
                headers=self.headers["Idan"],
            )
            assert r.status_code in (200, 201), r.text

    def spend(self, amount, paid_by, split=None, who="Idan", what="Pizza"):
        return self.client.post(
            f"/sessions/{self.id}/expenses",
            json={
                "description": what,
                "amount": amount,
                "paid_by": self.ids[paid_by],
                "split_between": split and [self.ids[name] for name in split],
            },
            headers=self.headers[who],
        )

    def expenses(self, who="Idan"):
        return self.client.get(
            f"/sessions/{self.id}/expenses", headers=self.headers[who]
        ).json()

    def close(self):
        r = self.client.post(f"/sessions/{self.id}/close", headers=self.headers["Idan"])
        assert r.status_code == 200, r.text

    def payments(self):
        return self.client.get(
            f"/sessions/{self.id}/settlements", headers=self.headers["Idan"]
        ).json()

    def ends_up_with(self):
        """What each person gets (+) or pays (-) once every payment is made."""
        total = Counter()
        for p in self.payments():
            total[p["to_name"]] += p["amount"]
            total[p["from_name"]] -= p["amount"]
        return dict(total)


@pytest.fixture()
def night(client):
    return Night(client)


@pytest.mark.parametrize("people", [1, 2, 3, 6, 7])
@pytest.mark.parametrize("amount", [1, 5, 100, 9999, 10000, 12345])
def test_shares_always_add_up(amount, people):
    shares = split_evenly(amount, [uuid.uuid4() for _ in range(people)]).values()
    assert sum(shares) == amount
    assert max(shares) - min(shares) <= 1


def test_poker_and_pizza_become_one_set_of_payments(night):
    night.result("Idan", 10000, 16000)  # +60
    night.result("Dana", 10000, 4000)  # -60
    # Dana lost 60 but paid 90 for the pizza, 30 of it her own.
    assert night.spend(9000, paid_by="Dana").status_code == 201
    night.result("Moshe", 5000, 5000)  # came late, still ate
    night.close()
    assert night.ends_up_with() == {"Idan": 3000, "Moshe": -3000}


def test_an_expense_can_be_shared_by_some(night):
    night.result("Idan", 10000, 10000)
    night.result("Dana", 10000, 10000)
    night.spend(8000, paid_by="Omer", split=["Dana", "Moshe"], what="Whisky")
    listed = night.expenses()[0]
    assert listed["paid_by"]["display_name"] == "Omer"  # who wasn't even playing
    assert [p["display_name"] for p in listed["split_between"]] == ["Dana", "Moshe"]
    night.close()
    assert night.ends_up_with() == {"Omer": 8000, "Dana": -4000, "Moshe": -4000}


def test_random_nights_balance_to_the_last_agora(night):
    rng = random.Random(7)
    names = ["Idan", "Dana", "Omer", "Moshe"]
    for _ in range(25):
        night.new_session()
        expected = Counter()
        pot = 0
        for name in names[1:]:
            bought, cashed_out = rng.randint(1, 30000), rng.randint(0, 9000)
            night.result(name, bought, cashed_out)
            expected[name] += cashed_out - bought
            pot += bought - cashed_out
        night.result("Idan", 30000, 30000 + pot)
        expected["Idan"] += pot
        rounding = 0
        for _ in range(rng.randint(1, 4)):
            amount, payer = rng.randint(1, 40000), rng.choice(names)
            people = rng.sample(names, rng.randint(1, 4))
            assert night.spend(amount, paid_by=payer, split=people).status_code == 201
            expected[payer] += amount
            for name in people:
                expected[name] -= amount / len(people)
            rounding += 1
        night.close()
        paid = night.ends_up_with()
        assert sum(paid.values()) == 0
        for name in names:
            assert abs(paid.get(name, 0) - expected[name]) < rounding


def test_poker_results_stay_poker(night):
    def poker():
        base, who = f"/groups/{night.group_id}", {"headers": night.headers["Idan"]}
        pair = {"a": night.ids["Dana"], "b": night.ids["Idan"]}
        get = night.client.get
        return (
            get(f"{base}/leaderboard", **who).json()["entries"],
            get(f"{base}/headtohead", params=pair, **who).json(),
        )

    night.result("Idan", 10000, 16000)
    night.result("Dana", 10000, 4000)
    night.close()
    before = poker()
    assert before[1]["a_paid_b"] == 6000

    night.spend(50000, paid_by="Dana", what="The room")
    assert night.ends_up_with() == {"Dana": 19000, "Idan": -19000}
    assert poker() == before


def test_forgotten_pizza_can_be_added_after_closing(night):
    night.result("Idan", 10000, 16000)
    night.result("Dana", 10000, 4000)
    night.close()
    assert night.ends_up_with() == {"Idan": 6000, "Dana": -6000}

    assert night.spend(4000, paid_by="Dana", who="Dana").status_code == 403  # host only now
    assert night.spend(4000, paid_by="Dana").status_code == 201
    assert night.ends_up_with() == {"Idan": 4000, "Dana": -4000}

    # Once money has changed hands, the payments must not move under people's feet.
    payment = f"/settlements/{night.payments()[0]['id']}"
    host = night.headers["Idan"]
    night.client.patch(payment, json={"status": "paid"}, headers=host)
    pizza = f"/expenses/{night.expenses()[0]['id']}"
    assert night.spend(4000, paid_by="Dana").status_code == 409
    assert night.client.delete(pizza, headers=host).status_code == 409

    night.client.patch(payment, json={"status": "pending"}, headers=host)
    assert night.client.delete(pizza, headers=host).status_code == 204
    assert night.ends_up_with() == {"Idan": 6000, "Dana": -6000}


def test_who_can_remove_an_expense(night):
    night.result("Idan", 10000, 10000)

    def remove(expense, who):
        path = f"/expenses/{expense['id']}"
        return night.client.delete(path, headers=night.headers[who]).status_code

    by_dana = night.spend(4000, paid_by="Dana", who="Dana").json()
    assert [e["can_remove"] for e in night.expenses("Omer")] == [False]
    assert [e["can_remove"] for e in night.expenses("Dana")] == [True]
    assert remove(by_dana, "Omer") == 403
    assert remove(by_dana, "Dana") == 204
    # Omer added it, Dana paid it: either can, and so can the host.
    for who in ("Omer", "Dana", "Idan"):
        assert remove(night.spend(4000, paid_by="Dana", who="Omer").json(), who) == 204
    assert night.expenses() == []


def test_only_the_group_takes_part(night):
    pizza = night.spend(4000, paid_by="Idan").json()
    stranger = {"headers": night.headers["Noa"]}
    listing = f"/sessions/{night.id}/expenses"
    assert night.client.get(listing, **stranger).status_code == 404
    assert night.spend(4000, paid_by="Idan", who="Noa").status_code == 404
    assert night.client.delete(f"/expenses/{pizza['id']}", **stranger).status_code == 404
    assert night.spend(4000, paid_by="Noa").status_code == 404
    assert night.spend(4000, paid_by="Idan", split=["Idan", "Noa"]).status_code == 404


def test_an_expense_needs_a_name_and_an_amount(night):
    assert night.spend(0, paid_by="Idan").status_code == 422
    assert night.spend(4000, paid_by="Idan", what="").status_code == 422
    assert night.spend(4000, paid_by="Idan", split=[]).status_code == 422  # shared by nobody


def test_a_name_counts_once(night):
    night.result("Idan", 10000, 10000)
    night.spend(3000, paid_by="Idan", split=["Dana", "Dana", "Omer"])
    night.close()
    assert night.ends_up_with() == {"Idan": 3000, "Dana": -1500, "Omer": -1500}
