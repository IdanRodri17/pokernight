"""Groups & membership: create -> host, join-by-code, member-only reads,
host-only edits + removal."""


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
