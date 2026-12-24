"""Year in review: the numbers, both kinds of games, and the picture."""
import io
import uuid
from datetime import date

import pytest
from PIL import Image

from app.services.bankroll import BankrollResult
from app.services.recap import build_recap
from app.services.recap_image import render_recap

THURSDAY = uuid.uuid4()


def _result(day, net, table="Thursday Night", group_id=THURSDAY):
    return BankrollResult(
        played_on=date.fromisoformat(day),
        location=f"{table}, {day}",
        net=net,
        source="group",
        ref_id=uuid.uuid4(),
        group_id=group_id,
        table=table,
    )


def test_the_year_in_numbers():
    recap = build_recap(
        [
            _result("2026-03-20", 9000),  # the order doesn't matter
            _result("2026-01-05", 3000),
            _result("2026-02-02", 4000),
            _result("2026-02-16", -2000, "Casino", None),
            _result("2026-04-01", 0),
            _result("2025-12-31", 99900),
            _result("2027-01-01", -99900),
        ],
        2026,
    )
    assert (recap.games, recap.wins, recap.net, recap.best_run) == (5, 3, 14000, 2)
    assert recap.best_night.played_on == date(2026, 3, 20)
    assert recap.usual_table == (THURSDAY, "Thursday Night")
    assert [(m.net, m.games) for m in recap.months[:4]] == [
        (3000, 1),
        (2000, 2),
        (9000, 1),
        (0, 1),
    ]
    assert all(m.games == 0 for m in recap.months[4:])


def test_two_tables_with_the_same_name_are_two_tables():
    other = uuid.uuid4()
    recap = build_recap(
        [
            _result("2026-01-01", 0, group_id=uuid.uuid4()),
            _result("2026-01-02", 0, group_id=other),
            _result("2026-01-03", 0, group_id=other),
        ],
        2026,
    )
    assert recap.usual_table == (other, "Thursday Night")


def test_a_year_without_a_win():
    recap = build_recap([_result("2026-01-05", -3000)], 2026)
    assert (recap.best_night, recap.best_run, recap.wins) == (None, 0, 0)
    empty = build_recap([], 2026)
    assert (empty.games, empty.net, empty.usual_table) == (0, 0, None)


@pytest.mark.parametrize("amounts", [True, False])
@pytest.mark.parametrize(
    "nets",
    [
        [0],
        [-5000],
        [1, -999999999],  # a tiny bar next to a huge one
        [100, 200, 300, -400, 500],
    ],
)
def test_the_picture_can_be_drawn_for_any_year(nets, amounts):
    results = [_result(f"2026-{i + 1:02}-10", net) for i, net in enumerate(nets)]
    recap = build_recap(results, 2026)
    png = render_recap(recap, uuid.uuid4(), "דניאל " * 20, "ILS", amounts=amounts)
    assert Image.open(io.BytesIO(png)).size == (1080, 1350)


# --- API ---


def _signup(client, email, name):
    r = client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _night(client, host, group_id, played_on, results, close=True):
    """Play a night. `results`: (user id or None for the host, bought, cashed out)."""
    night = client.post(
        f"/groups/{group_id}/sessions", json={"played_on": played_on}, headers=host
    ).json()["id"]
    for user_id, bought, cashed_out in results:
        body = {"amount": bought, "user_id": user_id}
        client.post(f"/sessions/{night}/buyins", json=body, headers=host)
        body = {"amount": cashed_out, "user_id": user_id}
        client.put(f"/sessions/{night}/cashout", json=body, headers=host)
    if close:
        assert client.post(f"/sessions/{night}/close", headers=host).status_code == 200
    return night


def _recap(client, who, year=2026, **params):
    return client.get("/me/recap", params={"year": year, **params}, headers=who).json()


@pytest.fixture()
def host(client):
    return _signup(client, "idan@example.com", "Idan")


def test_both_kinds_of_games_count(client, host):
    group = client.post("/groups", json={"name": "Thursday"}, headers=host).json()["id"]
    dana, omer = (
        client.post(
            f"/groups/{group}/members/guest", json={"display_name": name}, headers=host
        ).json()["user_id"]
        for name in ("Dana", "Omer")
    )
    _night(client, host, group, "2026-01-08", [(None, 5000, 8000), (dana, 5000, 2000)])
    _night(
        client, host, group, "2026-02-05",
        [(None, 5000, 4000), (dana, 5000, 5000), (omer, 5000, 6000)],
    )
    _night(client, host, group, "2026-03-05", [(None, 5000, 9999)], close=False)  # still open
    casino = {"played_on": "2026-05-01", "location": "Casino", "net": 20000}
    assert client.post("/me/entries", json=casino, headers=host).status_code == 201
    client.post("/me/entries", json={**casino, "played_on": "2024-05-01"}, headers=host)

    recap = _recap(client, host)
    assert (recap["games"], recap["wins"], recap["net"]) == (3, 2, 22000)
    assert recap["years"] == [2026, 2024]
    assert recap["best_night"] == {"date": "2026-05-01", "name": "Casino", "net": 20000}
    assert recap["usual_table"] == {"group_id": group, "name": "Thursday"}
    assert recap["most_nights_with"] == {"user_id": dana, "name": "Dana", "nights": 2}
    assert recap["months"][1] == {"net": -1000, "games": 1}


def test_the_best_night_goes_by_its_own_name(client, host):
    group = client.post("/groups", json={"name": "Thursday"}, headers=host).json()["id"]
    dana = client.post(
        f"/groups/{group}/members/guest", json={"display_name": "Dana"}, headers=host
    ).json()["user_id"]
    results = [(None, 5000, 8000), (dana, 5000, 2000)]
    night = _night(client, host, group, "2026-01-08", results, close=False)
    client.patch(f"/sessions/{night}", json={"title": "Birthday game"}, headers=host)
    client.post(f"/sessions/{night}/close", headers=host)
    assert _recap(client, host)["best_night"]["name"] == "Birthday game"


def test_shekels_and_dollars_are_not_added_up(client, host):
    vegas = client.post(
        "/groups", json={"name": "Vegas", "currency": "USD"}, headers=host
    ).json()["id"]
    _night(client, host, vegas, "2026-06-01", [(None, 5000, 5000)])
    entry = {"played_on": "2026-05-01", "location": "Casino", "net": 20000}
    client.post("/me/entries", json=entry, headers=host)

    own = _recap(client, host)
    assert (own["currency"], own["currencies"]) == ("ILS", ["ILS", "USD"])
    assert (own["games"], own["net"], own["usual_table"]["name"]) == (1, 20000, "Casino")
    dollars = _recap(client, host, currency="usd")
    assert (dollars["currency"], dollars["games"], dollars["net"]) == ("USD", 1, 0)
    assert dollars["usual_table"]["name"] == "Vegas"


def test_nobody_elses_year(client, host):
    entry = {"played_on": "2026-05-01", "location": "Casino", "net": 20000}
    client.post("/me/entries", json=entry, headers=host)
    recap = _recap(client, _signup(client, "noa@example.com", "Noa"))
    assert (recap["games"], recap["years"], recap["most_nights_with"]) == (0, [], None)
    assert client.get("/me/recap", params={"year": 2026}).status_code == 401


def test_the_picture(client, host):
    url = "/me/recap/image"
    assert client.get(url, params={"year": 2026}, headers=host).status_code == 404
    entry = {"played_on": "2026-05-01", "location": "Casino", "net": 20000}
    client.post("/me/entries", json=entry, headers=host)
    with_sums = client.get(url, params={"year": 2026}, headers=host)
    without = client.get(url, params={"year": 2026, "amounts": False}, headers=host)
    for r in (with_sums, without):
        assert r.status_code == 200
        assert r.headers["content-type"] == "image/png"
        assert r.headers["cache-control"] == "private, no-store"
    assert with_sums.content != without.content
    assert client.get(url, params={"year": 1}, headers=host).status_code == 422
    dollars = {"year": 2026, "currency": "USD"}
    assert client.get(url, params=dollars, headers=host).status_code == 404
