"""Guest players: a host adds a name-only guest, reports their buy-ins/cash-out,
and the guest flows through settlement like a real player."""


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def test_host_adds_guest(client):
    host = _signup(client, "gh@x.com", "Host")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    r = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "Dave"}, headers=_auth(host)
    )
    assert r.status_code == 201
    assert r.json()["display_name"] == "Dave"
    assert r.json()["is_guest"] is True
    detail = client.get(f"/groups/{gid}", headers=_auth(host)).json()
    guests = [m for m in detail["members"] if m["is_guest"]]
    assert len(guests) == 1 and guests[0]["display_name"] == "Dave"


def test_non_host_cannot_add_guest(client):
    host = _signup(client, "gh2@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "gm2@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    r = client.post(
        f"/groups/{g['id']}/members/guest", json={"display_name": "X"}, headers=_auth(member)
    )
    assert r.status_code == 403


def test_host_reports_for_guest_through_settlement(client):
    host = _signup(client, "gh3@x.com", "Host")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    guest_uid = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "Dave"}, headers=_auth(host)
    ).json()["user_id"]
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]

    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    body = client.post(
        f"/sessions/{sid}/buyins",
        json={"amount": 10000, "user_id": guest_uid},
        headers=_auth(host),
    ).json()
    dave = next(p for p in body["players"] if p["user_id"] == guest_uid)
    assert dave["is_guest"] is True
    assert dave["buy_in_total"] == 10000

    client.put(f"/sessions/{sid}/cashout", json={"amount": 5000}, headers=_auth(host))
    client.put(
        f"/sessions/{sid}/cashout",
        json={"amount": 15000, "user_id": guest_uid},
        headers=_auth(host),
    )
    client.post(f"/sessions/{sid}/close", headers=_auth(host))

    setts = client.get(f"/sessions/{sid}/settlements", headers=_auth(host)).json()
    assert len(setts) == 1
    assert setts[0]["amount"] == 5000
    assert setts[0]["to_name"] == "Dave"  # the guest won; the host pays the guest


def test_member_cannot_report_for_another(client):
    host = _signup(client, "gh4@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, "gm4@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))
    guest_uid = client.post(
        f"/groups/{g['id']}/members/guest", json={"display_name": "Dave"}, headers=_auth(host)
    ).json()["user_id"]
    sid = client.post(f"/groups/{g['id']}/sessions", json={}, headers=_auth(host)).json()["id"]
    r = client.post(
        f"/sessions/{sid}/buyins",
        json={"amount": 5000, "user_id": guest_uid},
        headers=_auth(member),
    )
    assert r.status_code == 403
