"""Groups & membership: create -> host, join-by-code, member-only reads,
host-only edits + removal."""
from datetime import date


def _signup(client, email, name="User"):
    r = client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    )
    return r.json()["access_token"]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_create_group_makes_creator_host(client):
    t = _signup(client, "host@example.com", "Host")
    r = client.post("/groups", json={"name": "Thursday Night"}, headers=_auth(t))
    assert r.status_code == 201
    body = r.json()
    assert body["name"] == "Thursday Night"
    assert body["role"] == "host"
    assert body["currency"] == "ILS"
    assert len(body["invite_code"]) >= 4


def test_join_by_code(client):
    host = _signup(client, "h@example.com", "Host")
    code = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()[
        "invite_code"
    ]
    member = _signup(client, "m@example.com", "Mem")
    r = client.post("/groups/join", json={"invite_code": code}, headers=_auth(member))
    assert r.status_code == 200
    assert r.json()["role"] == "member"
    assert len(client.get("/groups", headers=_auth(member)).json()) == 1


def test_join_bad_code_is_404(client):
    t = _signup(client, "x@example.com")
    r = client.post("/groups/join", json={"invite_code": "NOPE12"}, headers=_auth(t))
    assert r.status_code == 404


def test_detail_requires_membership(client):
    host = _signup(client, "h2@example.com")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    outsider = _signup(client, "o@example.com")
    assert client.get(f"/groups/{gid}", headers=_auth(outsider)).status_code == 404
    detail = client.get(f"/groups/{gid}", headers=_auth(host)).json()
    assert detail["name"] == "G"
    assert len(detail["members"]) == 1


def test_only_host_can_update(client):
    host = _signup(client, "h3@example.com")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "m3@example.com")
    client.post(
        "/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member)
    )
    assert (
        client.patch(
            f"/groups/{g['id']}", json={"name": "X"}, headers=_auth(member)
        ).status_code
        == 403
    )
    r = client.patch(f"/groups/{g['id']}", json={"name": "Renamed"}, headers=_auth(host))
    assert r.status_code == 200
    assert r.json()["name"] == "Renamed"


def test_host_can_remove_member(client):
    host = _signup(client, "h4@example.com")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "m4@example.com")
    client.post(
        "/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member)
    )
    member_uid = client.get("/auth/me", headers=_auth(member)).json()["id"]
    r = client.delete(f"/groups/{g['id']}/members/{member_uid}", headers=_auth(host))
    assert r.status_code == 204
    assert client.get("/groups", headers=_auth(member)).json() == []


def _night(client, host, gid, played_on, my_net, close=True):
    """A night between the host and a guest, in which the host wins `my_net`."""
    guest = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "Dana"}, headers=_auth(host)
    ).json()["user_id"]
    night = client.post(
        f"/groups/{gid}/sessions", json={"played_on": played_on}, headers=_auth(host)
    ).json()
    for player, net in ((None, my_net), (guest, -my_net)):
        body = {"user_id": player} if player else {}
        url = f"/sessions/{night['id']}"
        client.post(f"{url}/buyins", json={"amount": 6000, **body}, headers=_auth(host))
        client.post(f"{url}/buyins", json={"amount": 4000, **body}, headers=_auth(host))
        client.put(f"{url}/cashout", json={"amount": 10000 + net, **body}, headers=_auth(host))
    if close:
        assert client.post(f"{url}/close", headers=_auth(host)).status_code == 200
    return night["id"]


def test_new_group_uses_its_creators_currency(client):
    host = _signup(client, "usd@example.com")
    client.patch("/me", json={"currency": "USD"}, headers=_auth(host))
    group = client.post("/groups", json={"name": "Vegas"}, headers=_auth(host)).json()
    assert group["currency"] == "USD"
    chosen = client.post(
        "/groups", json={"name": "Berlin", "currency": "eur"}, headers=_auth(host)
    ).json()
    assert chosen["currency"] == "EUR"
    bad = client.post("/groups", json={"name": "X", "currency": "=1+"}, headers=_auth(host))
    assert bad.status_code == 422


def test_home_cards_show_players_result_and_running_night(client):
    today = date.today()
    host = _signup(client, "cards@example.com", "Idan")
    old = client.post("/groups", json={"name": "Old"}, headers=_auth(host)).json()["id"]
    busy = client.post("/groups", json={"name": "Busy"}, headers=_auth(host)).json()["id"]

    def cards():
        return {g["name"]: g for g in client.get("/groups", headers=_auth(host)).json()}

    assert cards()["Busy"]["my_net_this_year"] is None  # nothing played yet, not zero
    _night(client, host, busy, today.isoformat(), 3000)
    _night(client, host, busy, today.isoformat(), -500)
    _night(client, host, busy, date(today.year - 1, 12, 31).isoformat(), 9999)
    running = _night(client, host, old, today.isoformat(), 0, close=False)

    shown = client.get("/groups", headers=_auth(host)).json()
    assert [g["name"] for g in shown] == ["Old", "Busy"]  # the one being played comes first
    assert cards()["Busy"]["my_net_this_year"] == 2500
    assert cards()["Busy"]["open_session_id"] is None
    assert cards()["Old"]["my_net_this_year"] is None
    assert cards()["Old"]["open_session_id"] == running
    assert sorted(p["display_name"] for p in cards()["Old"]["players"]) == ["Dana", "Idan"]


def test_home_cards_leave_out_removed_players(client):
    host = _signup(client, "left@example.com", "Idan")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    guest = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "Dana"}, headers=_auth(host)
    ).json()["user_id"]
    client.delete(f"/groups/{gid}/members/{guest}", headers=_auth(host))
    [card] = client.get("/groups", headers=_auth(host)).json()
    assert [p["display_name"] for p in card["players"]] == ["Idan"]
