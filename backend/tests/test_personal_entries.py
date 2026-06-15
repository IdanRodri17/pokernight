"""Personal bankroll entries CRUD (Phase 1B, step 1B.1), driven over HTTP.

Money is integer minor units everywhere. Entries are strictly per-user.
"""


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def test_create_with_net_only(client):
    tok = _signup(client, "pe1@x.com")
    r = client.post(
        "/me/entries",
        json={"played_on": "2026-05-23", "location": "Moshe's", "net": 10000},
        headers=_auth(tok),
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["net"] == 10000
    assert body["buy_in"] is None
    assert body["cash_out"] is None
    assert body["location"] == "Moshe's"


def test_create_with_buy_in_and_cash_out_derives_net(client):
    tok = _signup(client, "pe2@x.com")
    r = client.post(
        "/me/entries",
        json={
            "played_on": "2026-06-01",
            "location": "Amanda's",
            "buy_in": 10000,
            "cash_out": 15000,
        },
        headers=_auth(tok),
    )
    assert r.status_code == 201, r.text
    assert r.json()["net"] == 5000


def test_create_with_consistent_net_and_amounts(client):
    tok = _signup(client, "pe3@x.com")
    r = client.post(
        "/me/entries",
        json={
            "played_on": "2026-06-01",
            "location": "Amanda's",
            "net": 5000,
            "buy_in": 10000,
            "cash_out": 15000,
        },
        headers=_auth(tok),
    )
    assert r.status_code == 201, r.text
    assert r.json()["net"] == 5000


def test_create_negative_net(client):
    tok = _signup(client, "pe4@x.com")
    r = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "Amanda's", "net": -5000},
        headers=_auth(tok),
    )
    assert r.status_code == 201, r.text
    assert r.json()["net"] == -5000


def test_create_rejects_mismatched_net(client):
    tok = _signup(client, "pe5@x.com")
    r = client.post(
        "/me/entries",
        json={
            "played_on": "2026-06-01",
            "location": "Amanda's",
            "net": 9999,
            "buy_in": 10000,
            "cash_out": 15000,
        },
        headers=_auth(tok),
    )
    assert r.status_code == 422


def test_create_rejects_no_net_and_no_amounts(client):
    tok = _signup(client, "pe6@x.com")
    r = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "Amanda's"},
        headers=_auth(tok),
    )
    assert r.status_code == 422


def test_create_rejects_only_buy_in(client):
    tok = _signup(client, "pe7@x.com")
    r = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "Amanda's", "buy_in": 10000},
        headers=_auth(tok),
    )
    assert r.status_code == 422


def test_create_rejects_only_cash_out(client):
    tok = _signup(client, "pe7b@x.com")
    r = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "Amanda's", "cash_out": 15000},
        headers=_auth(tok),
    )
    assert r.status_code == 422


def test_create_rejects_net_with_a_single_amount(client):
    # buy_in and cash_out must travel as a pair, even when net is supplied
    tok = _signup(client, "pe7c@x.com")
    only_buy_in = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "X", "net": 5000, "buy_in": 10000},
        headers=_auth(tok),
    )
    only_cash_out = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "X", "net": 3000, "cash_out": 8000},
        headers=_auth(tok),
    )
    assert only_buy_in.status_code == 422
    assert only_cash_out.status_code == 422


def test_list_is_newest_first_and_own_only(client):
    a = _signup(client, "pe8a@x.com", "A")
    b = _signup(client, "pe8b@x.com", "B")
    client.post(
        "/me/entries",
        json={"played_on": "2026-01-01", "location": "Old", "net": 100},
        headers=_auth(a),
    )
    client.post(
        "/me/entries",
        json={"played_on": "2026-06-10", "location": "New", "net": 200},
        headers=_auth(a),
    )
    client.post(
        "/me/entries",
        json={"played_on": "2026-06-15", "location": "B-game", "net": 999},
        headers=_auth(b),
    )

    rows = client.get("/me/entries", headers=_auth(a)).json()
    assert [e["location"] for e in rows] == ["New", "Old"]  # played_on desc
    assert all(e["location"] != "B-game" for e in rows)  # never another user's

    b_rows = client.get("/me/entries", headers=_auth(b)).json()
    assert len(b_rows) == 1
    assert b_rows[0]["location"] == "B-game"


def test_patch_own_entry(client):
    tok = _signup(client, "pe9@x.com")
    eid = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "Amanda's", "net": 5000},
        headers=_auth(tok),
    ).json()["id"]
    r = client.patch(
        f"/me/entries/{eid}",
        json={"played_on": "2026-06-02", "location": "Moshe's", "net": -2000},
        headers=_auth(tok),
    )
    assert r.status_code == 200, r.text
    assert r.json()["net"] == -2000
    assert r.json()["location"] == "Moshe's"


def test_patch_other_users_entry_404(client):
    a = _signup(client, "pe10a@x.com", "A")
    b = _signup(client, "pe10b@x.com", "B")
    eid = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "A-game", "net": 5000},
        headers=_auth(a),
    ).json()["id"]
    r = client.patch(
        f"/me/entries/{eid}",
        json={"played_on": "2026-06-01", "location": "hijacked", "net": 1},
        headers=_auth(b),
    )
    assert r.status_code == 404
    # untouched for the owner
    assert client.get("/me/entries", headers=_auth(a)).json()[0]["location"] == "A-game"


def test_delete_own_and_reject_others(client):
    a = _signup(client, "pe11a@x.com", "A")
    b = _signup(client, "pe11b@x.com", "B")
    eid = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "A-game", "net": 5000},
        headers=_auth(a),
    ).json()["id"]

    assert client.delete(f"/me/entries/{eid}", headers=_auth(b)).status_code == 404
    assert client.delete(f"/me/entries/{eid}", headers=_auth(a)).status_code == 204
    assert client.get("/me/entries", headers=_auth(a)).json() == []


def test_patch_detailed_then_switch_to_net_only_clears_amounts(client):
    # PATCH is a full replace: a net-only body must null out stored buy_in/cash_out
    tok = _signup(client, "pe12@x.com")
    eid = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "X", "buy_in": 10000, "cash_out": 15000},
        headers=_auth(tok),
    ).json()["id"]
    r = client.patch(
        f"/me/entries/{eid}",
        json={"played_on": "2026-06-01", "location": "X", "net": 4000},
        headers=_auth(tok),
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["net"] == 4000
    assert body["buy_in"] is None
    assert body["cash_out"] is None


def test_patch_detailed_derives_net_and_rejects_mismatch(client):
    tok = _signup(client, "pe13@x.com")
    eid = client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "X", "net": 5000},
        headers=_auth(tok),
    ).json()["id"]
    derived = client.patch(
        f"/me/entries/{eid}",
        json={"played_on": "2026-06-01", "location": "X", "buy_in": 10000, "cash_out": 13000},
        headers=_auth(tok),
    )
    assert derived.status_code == 200, derived.text
    assert derived.json()["net"] == 3000

    mismatch = client.patch(
        f"/me/entries/{eid}",
        json={
            "played_on": "2026-06-01",
            "location": "X",
            "net": 999,
            "buy_in": 10000,
            "cash_out": 13000,
        },
        headers=_auth(tok),
    )
    assert mismatch.status_code == 422


def test_optional_fields_round_trip(client):
    tok = _signup(client, "pe14@x.com")
    r = client.post(
        "/me/entries",
        json={
            "played_on": "2026-06-01",
            "location": "Casino",
            "buy_in": 20000,
            "cash_out": 35000,
            "game_type": "NLH cash",
            "stakes": "1/2",
            "duration_min": 240,
            "notes": "ran hot",
        },
        headers=_auth(tok),
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["net"] == 15000
    assert body["game_type"] == "NLH cash"
    assert body["stakes"] == "1/2"
    assert body["duration_min"] == 240
    assert body["notes"] == "ran hot"
    # and they survive a re-fetch
    fetched = client.get("/me/entries", headers=_auth(tok)).json()[0]
    assert fetched["duration_min"] == 240
    assert fetched["notes"] == "ran hot"
