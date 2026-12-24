"""Tournaments: the blinds a table saves, and prizes that become results."""
import pytest

LEVELS = [
    {"small_blind": 25, "big_blind": 50, "duration_min": 15},
    {"is_break": True, "duration_min": 10},
    {"small_blind": 50, "big_blind": 100, "ante": 100, "duration_min": 15},
]


def _signup(client, name):
    r = client.post(
        "/auth/signup",
        json={
            "email": f"{name.lower()}@example.com",
            "password": "password123",
            "display_name": name,
        },
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def table(client):
    """Idan hosts, Dana plays, and Noa is not at the table."""
    host, member, stranger = (_signup(client, name) for name in ("Idan", "Dana", "Noa"))
    group = client.post("/groups", json={"name": "Thursday"}, headers=host).json()
    client.post("/groups/join", json={"invite_code": group["invite_code"]}, headers=member)
    return group["id"], host, member, stranger


def _me(client, headers):
    return client.get("/auth/me", headers=headers).json()["id"]


# --- Blinds ---


def test_save_change_and_delete_blinds(client, table):
    group, host, member, _ = table
    url = f"/groups/{group}/blind-structures"
    r = client.post(url, json={"name": "Our usual", "levels": LEVELS}, headers=host)
    assert r.status_code == 201
    saved = r.json()
    assert saved["levels"][1] == {
        "is_break": True,
        "small_blind": 0,
        "big_blind": 0,
        "ante": 0,
        "duration_min": 10,
    }
    # Everybody at the table can play with them.
    assert client.get(url, headers=member).json() == [saved]

    one = f"/blind-structures/{saved['id']}"
    r = client.put(one, json={"name": "Turbo", "levels": LEVELS[:1]}, headers=host)
    assert (r.json()["name"], len(r.json()["levels"])) == ("Turbo", 1)
    assert client.delete(one, headers=host).status_code == 204
    assert client.get(url, headers=host).json() == []
    assert client.delete(one, headers=host).status_code == 404


def test_only_the_host_looks_after_the_blinds(client, table):
    group, host, member, stranger = table
    url = f"/groups/{group}/blind-structures"
    body = {"name": "Our usual", "levels": LEVELS}
    saved = client.post(url, json=body, headers=host).json()
    one = f"/blind-structures/{saved['id']}"

    for who, answer in ((member, 403), (stranger, 404)):
        assert client.post(url, json=body, headers=who).status_code == answer
        assert client.put(one, json=body, headers=who).status_code == answer
        assert client.delete(one, headers=who).status_code == answer
    assert client.get(url, headers=stranger).status_code == 404
    assert client.get(url).status_code == 401
    assert client.get(url, headers=host).json() == [saved]


@pytest.mark.parametrize(
    "levels",
    [
        [],
        [{"small_blind": 100, "big_blind": 50, "duration_min": 15}],
        [{"small_blind": 0, "big_blind": 50, "duration_min": 15}],
        [{"small_blind": 25, "big_blind": 50, "duration_min": 0}],
        [{"small_blind": 25, "big_blind": 50, "ante": -1, "duration_min": 15}],
    ],
)
def test_blinds_that_make_no_sense_are_refused(client, table, levels):
    group, host, *_ = table
    r = client.post(
        f"/groups/{group}/blind-structures", json={"name": "X", "levels": levels}, headers=host
    )
    assert r.status_code == 422


# --- Prizes ---


@pytest.fixture()
def night(client, table):
    """Three players bought in for 100 each, one of them twice."""
    group, host, member, _ = table
    guest = client.post(
        f"/groups/{group}/members/guest", json={"display_name": "Omer"}, headers=host
    ).json()["user_id"]
    night = client.post(f"/groups/{group}/sessions", json={}, headers=host).json()["id"]
    for who, body in ((host, {}), (member, {}), (host, {"user_id": guest}), (member, {})):
        client.post(f"/sessions/{night}/buyins", json={"amount": 10000, **body}, headers=who)
    return night, _me(client, host), _me(client, member), guest


def test_prizes_become_results(client, table, night):
    group, host, member, _ = table
    night, idan, dana, omer = night
    assert client.get(f"/sessions/{night}", headers=host).json()["type"] == "cash"

    prizes = [{"user_id": omer, "amount": 26000}, {"user_id": dana, "amount": 14000}]
    r = client.put(f"/sessions/{night}/prizes", json={"prizes": prizes}, headers=host)
    assert r.status_code == 200
    after = r.json()
    assert (after["type"], after["balance"]) == ("tournament", 0)
    assert {p["display_name"]: p["net"] for p in after["players"]} == {
        "Idan": -10000,
        "Dana": -6000,
        "Omer": 16000,
    }
    # What the host enters for you is yours to confirm, as always.
    assert {p["display_name"]: p["confirmed"] for p in after["players"]}["Dana"] is False

    assert client.post(f"/sessions/{night}/close", headers=host).status_code == 200
    summary = client.get(f"/groups/{group}/sessions", headers=member).json()[0]
    assert (summary["type"], summary["winner_name"]) == ("tournament", "Omer")
    board = client.get(f"/groups/{group}/leaderboard", headers=member).json()["entries"]
    assert board[0]["display_name"] == "Omer"


def test_prizes_have_to_be_the_whole_pot(client, table, night):
    _, host, *_ = table
    night, idan, _, _ = night
    url = f"/sessions/{night}/prizes"
    body = {"prizes": [{"user_id": idan, "amount": 30000}]}  # before the last rebuy
    r = client.put(url, json=body, headers=host)
    assert r.status_code == 409
    assert "pot has changed" in r.json()["detail"]
    players = client.get(f"/sessions/{night}", headers=host).json()["players"]
    assert all(p["cash_out"] is None for p in players)


def test_prizes_go_to_different_players_of_the_night(client, table, night):
    _, host, _, stranger = table
    night, idan, _, _ = night
    url = f"/sessions/{night}/prizes"
    twice = [{"user_id": idan, "amount": 20000}] * 2
    assert client.put(url, json={"prizes": twice}, headers=host).status_code == 400
    outsider = [{"user_id": _me(client, stranger), "amount": 40000}]
    assert client.put(url, json={"prizes": outsider}, headers=host).status_code == 400


def test_only_the_host_gives_out_prizes_while_the_night_is_open(client, table, night):
    _, host, member, stranger = table
    night, idan, _, _ = night
    url = f"/sessions/{night}/prizes"
    body = {"prizes": [{"user_id": idan, "amount": 40000}]}
    assert client.put(url, json=body, headers=member).status_code == 403
    assert client.put(url, json=body, headers=stranger).status_code == 404
    assert client.put(url, json=body, headers=host).status_code == 200
    client.post(f"/sessions/{night}/close", headers=host)
    assert client.put(url, json=body, headers=host).status_code == 409
