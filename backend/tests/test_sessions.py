"""Cash sessions: self-reported buy-ins + cash-out, derived totals, running
balance, self-only writes, and member-only reads."""


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _me_row(body):
    return next(p for p in body["players"] if p["is_me"])


def test_create_session_and_self_report(client):
    t = _signup(client, "a@x.com", "Alice")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(t)).json()["id"]
    s = client.post(f"/groups/{gid}/sessions", json={"title": "Night 1"}, headers=_auth(t))
    assert s.status_code == 201
    sid = s.json()["id"]

    client.post(f"/sessions/{sid}/buyins", json={"amount": 5000}, headers=_auth(t))
    body = client.post(
        f"/sessions/{sid}/buyins", json={"amount": 5000}, headers=_auth(t)
    ).json()
    me = _me_row(body)
    assert me["buy_in_total"] == 10000
    assert len(me["buy_ins"]) == 2

    body = client.put(
        f"/sessions/{sid}/cashout", json={"amount": 12000}, headers=_auth(t)
    ).json()
    me = _me_row(body)
    assert me["cash_out"] == 12000
    assert me["net"] == 2000
    assert body["total_buy_ins"] == 10000
    assert body["total_cash_outs"] == 12000
    assert body["balance"] == 2000


def test_two_player_balance_nets_to_zero(client):
    host = _signup(client, "h@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "m@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]

    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(member))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 15000}, headers=_auth(host))
    body = client.put(
        f"/sessions/{sid}/cashout", json={"amount": 5000}, headers=_auth(member)
    ).json()

    assert body["total_buy_ins"] == 20000
    assert body["total_cash_outs"] == 20000
    assert body["balance"] == 0
    assert len(body["players"]) == 2


def test_cannot_delete_another_players_buyin(client):
    host = _signup(client, "h2@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "m2@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]

    body = client.post(
        f"/sessions/{sid}/buyins", json={"amount": 5000}, headers=_auth(host)
    ).json()
    host_buyin_id = _me_row(body)["buy_ins"][0]["id"]
    r = client.delete(f"/buyins/{host_buyin_id}", headers=_auth(member))
    assert r.status_code == 403


def test_session_view_requires_membership(client):
    host = _signup(client, "h3@x.com")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]
    outsider = _signup(client, "o3@x.com")
    assert client.get(f"/sessions/{sid}", headers=_auth(outsider)).status_code == 404


def test_list_sessions_in_group(client):
    t = _signup(client, "l@x.com")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(t)).json()["id"]
    client.post(f"/groups/{gid}/sessions", json={"title": "S1"}, headers=_auth(t))
    client.post(f"/groups/{gid}/sessions", json={"title": "S2"}, headers=_auth(t))
    r = client.get(f"/groups/{gid}/sessions", headers=_auth(t))
    assert r.status_code == 200
    assert len(r.json()) == 2


def test_creator_can_rename_session(client):
    t = _signup(client, "r@x.com")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(t)).json()["id"]
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(t)).json()["id"]
    r = client.patch(f"/sessions/{sid}", json={"title": "Renamed Night"}, headers=_auth(t))
    assert r.status_code == 200
    assert r.json()["title"] == "Renamed Night"
    assert r.json()["can_rename"] is True


def test_non_host_non_creator_cannot_rename(client):
    host = _signup(client, "rh@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "rm@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]
    r = client.patch(f"/sessions/{sid}", json={"title": "X"}, headers=_auth(member))
    assert r.status_code == 403


def test_confirm_sets_flag(client):
    t = _signup(client, "c@x.com")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(t)).json()["id"]
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(t)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 5000}, headers=_auth(t))
    r = client.post(f"/sessions/{sid}/confirm", headers=_auth(t))
    assert r.status_code == 200
    assert _me_row(r.json())["confirmed"] is True


def test_close_blocks_on_imbalance_then_overrides(client):
    host = _signup(client, "ch@x.com", "Host")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 9500}, headers=_auth(host))  # 500 short
    blocked = client.post(f"/sessions/{sid}/close", headers=_auth(host))
    assert blocked.status_code == 409
    assert blocked.json()["detail"]["difference"] == -500
    # override closes it
    ok = client.post(f"/sessions/{sid}/close?override=true", headers=_auth(host))
    assert ok.status_code == 200
    assert ok.json()["status"] == "closed"


def test_close_succeeds_when_balanced(client):
    host = _signup(client, "cb@x.com", "Host")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 10000}, headers=_auth(host))
    r = client.post(f"/sessions/{sid}/close", headers=_auth(host))
    assert r.status_code == 200
    assert r.json()["status"] == "closed"


def test_close_generates_settlements(client):
    host = _signup(client, "seth@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "setm@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(member))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 5000}, headers=_auth(host))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 15000}, headers=_auth(member))
    client.post(f"/sessions/{sid}/close", headers=_auth(host))

    setts = client.get(f"/sessions/{sid}/settlements", headers=_auth(host)).json()
    assert len(setts) == 1
    assert setts[0]["amount"] == 5000
    assert setts[0]["from_name"] == "Host"  # host lost, owes the winner
    assert setts[0]["to_name"] == "Mem"
    assert setts[0]["status"] == "pending"

    paid = client.patch(
        f"/settlements/{setts[0]['id']}", json={"status": "paid"}, headers=_auth(host)
    )
    assert paid.status_code == 200
    assert paid.json()["status"] == "paid"
    assert paid.json()["paid_at"] is not None


def test_only_host_can_close(client):
    host = _signup(client, "oh@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "om@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]
    assert client.post(f"/sessions/{sid}/close", headers=_auth(member)).status_code == 403


def _host_and_member(client):
    host = _signup(client, "night-h@x.com", "Host")
    group = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "night-m@x.com", "Dana")
    client.post("/groups/join", json={"invite_code": group["invite_code"]}, headers=_auth(member))
    return host, member, group["id"]


def test_night_list_names_the_winner_and_my_result(client):
    host, member, gid = _host_and_member(client)
    nights = {}
    for title, member_out in (("Dana wins", 15000), ("All square", 10000), ("Running", 12000)):
        url = "/sessions/" + client.post(
            f"/groups/{gid}/sessions", json={"title": title}, headers=_auth(host)
        ).json()["id"]
        for token, amount in ((host, 20000 - member_out), (member, member_out)):
            client.post(f"{url}/buyins", json={"amount": 10000}, headers=_auth(token))
            client.put(f"{url}/cashout", json={"amount": amount}, headers=_auth(token))
        if title != "Running":
            assert client.post(f"{url}/close", headers=_auth(host)).status_code == 200
    for night in client.get(f"/groups/{gid}/sessions", headers=_auth(host)).json():
        nights[night["title"]] = night

    def result(title):
        return tuple(nights[title][k] for k in ("winner_name", "winner_net", "my_net"))

    assert result("Dana wins") == ("Dana", 5000, -5000)
    assert result("All square") == (None, None, 0)
    assert result("Running") == (None, None, None)  # results count once the night is closed
    assert nights["Dana wins"]["total_buy_ins"] == 20000
    assert nights["Dana wins"]["player_count"] == 2


def test_own_cash_out_needs_no_confirmation_but_the_hosts_does(client):
    host, member, gid = _host_and_member(client)
    night = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()
    assert night["started_at"]
    assert night["group_name"] == "G"
    assert {m["display_name"] for m in night["members"]} == {"Host", "Dana"}
    url = f"/sessions/{night['id']}"
    dana = client.get("/auth/me", headers=_auth(member)).json()["id"]

    def confirmed():
        players = client.get(url, headers=_auth(member)).json()["players"]
        return next(p["confirmed"] for p in players if p["user_id"] == dana)

    client.post(f"{url}/buyins", json={"amount": 10000}, headers=_auth(member))
    client.put(f"{url}/cashout", json={"amount": 10000}, headers=_auth(member))
    assert confirmed()
    buy = client.post(
        f"{url}/buyins", json={"amount": 5000, "user_id": dana}, headers=_auth(host)
    ).json()
    assert not confirmed()  # the host changed her numbers

    client.post(f"{url}/confirm", headers=_auth(member))
    assert confirmed()
    added = next(p for p in buy["players"] if p["user_id"] == dana)["buy_ins"][-1]["id"]
    client.delete(f"/buyins/{added}", headers=_auth(host))
    assert not confirmed()

    client.put(f"{url}/cashout", json={"amount": 9000, "user_id": dana}, headers=_auth(host))
    assert not confirmed()
