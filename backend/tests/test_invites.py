"""Invite links: the public preview, and replacing a code that got around."""


def _signup(client, email, name):
    r = client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    )
    return r.json()["access_token"]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def _group(client, token):
    r = client.post("/groups", json={"name": "Thursday Night"}, headers=_auth(token))
    return r.json()


def _join(client, token, code):
    return client.post("/groups/join", json={"invite_code": code}, headers=_auth(token))


def test_the_preview_needs_no_account_and_gives_nothing_private_away(client):
    host = _signup(client, "dana@example.com", "Dana")
    group = _group(client, host)
    dana = client.get("/auth/me", headers=_auth(host)).json()["id"]
    r = client.get(f"/invites/{group['invite_code']}")
    assert r.status_code == 200
    assert r.json() == {
        "group_id": group["id"],
        "group_name": "Thursday Night",
        "host": {"user_id": dana, "display_name": "Dana"},
        "member_count": 1,
    }


def test_the_preview_counts_only_current_members(client):
    host = _signup(client, "dana@example.com", "Dana")
    group = _group(client, host)
    friend = _signup(client, "omer@example.com", "Omer")
    _join(client, friend, group["invite_code"])
    path = f"/invites/{group['invite_code'].lower()}"  # typed by hand, any case works
    assert client.get(path).json()["member_count"] == 2

    friend_id = client.get("/auth/me", headers=_auth(friend)).json()["id"]
    client.delete(f"/groups/{group['id']}/members/{friend_id}", headers=_auth(host))
    assert client.get(path).json()["member_count"] == 1


def test_an_unknown_code_is_404(client):
    assert client.get("/invites/NOPE12").status_code == 404


def test_a_replaced_code_stops_working_everywhere(client):
    host = _signup(client, "dana@example.com", "Dana")
    group = _group(client, host)
    old = group["invite_code"]
    removed = _signup(client, "omer@example.com", "Omer")
    _join(client, removed, old)
    removed_id = client.get("/auth/me", headers=_auth(removed)).json()["id"]
    client.delete(f"/groups/{group['id']}/members/{removed_id}", headers=_auth(host))

    r = client.post(f"/groups/{group['id']}/invite-code", headers=_auth(host))
    assert r.status_code == 200
    new = r.json()["invite_code"]
    assert new != old
    assert client.get(f"/invites/{old}").status_code == 404
    assert _join(client, removed, old).status_code == 404
    assert client.get(f"/invites/{new}").json()["group_name"] == "Thursday Night"


def test_only_the_host_can_replace_the_code(client):
    host = _signup(client, "dana@example.com", "Dana")
    group = _group(client, host)
    friend = _signup(client, "omer@example.com", "Omer")
    _join(client, friend, group["invite_code"])
    outsider = _signup(client, "noa@example.com", "Noa")

    path = f"/groups/{group['id']}/invite-code"
    assert client.post(path, headers=_auth(friend)).status_code == 403
    assert client.post(path, headers=_auth(outsider)).status_code == 404
    assert client.get(f"/invites/{group['invite_code']}").status_code == 200
