"""Per-user profile: preferred currency (and display name) via PATCH /me,
surfaced on /auth/me, personal hands, and the bankroll.
"""


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


PERSONAL = {
    "board": ["2H", "7S", "AH", "KD", "5C"],
    "players": [
        {"name": "Me", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Two Pair"},
    ],
    "pot": 5000,
    "winning_hand": "Two Pair",
}


def test_default_currency_is_ils(client):
    tok = _signup(client, "pr1@x.com")
    assert client.get("/auth/me", headers=_auth(tok)).json()["currency"] == "ILS"


def test_patch_me_updates_currency_and_name(client):
    tok = _signup(client, "pr2@x.com", "Old")
    r = client.patch("/me", json={"currency": "usd", "display_name": "New"}, headers=_auth(tok))
    assert r.status_code == 200, r.text
    assert r.json()["currency"] == "USD"  # normalized upper
    assert r.json()["display_name"] == "New"
    assert client.get("/auth/me", headers=_auth(tok)).json()["currency"] == "USD"


def test_personal_hand_uses_user_currency(client):
    tok = _signup(client, "pr3@x.com")
    client.patch("/me", json={"currency": "EUR"}, headers=_auth(tok))
    hid = client.post("/me/hands", json=PERSONAL, headers=_auth(tok)).json()["id"]
    assert client.get(f"/hands/{hid}", headers=_auth(tok)).json()["currency"] == "EUR"
    assert client.get("/me/hands", headers=_auth(tok)).json()[0]["currency"] == "EUR"


def test_bankroll_returns_user_currency(client):
    tok = _signup(client, "pr4@x.com")
    client.patch("/me", json={"currency": "GBP"}, headers=_auth(tok))
    assert client.get("/me/bankroll", headers=_auth(tok)).json()["currency"] == "GBP"


def test_patch_me_requires_auth(client):
    assert client.patch("/me", json={"currency": "USD"}).status_code == 401


def test_patch_me_rejects_bad_currency(client):
    tok = _signup(client, "pr9@x.com")
    for bad in ["=1+", "12A", "USDD", "US"]:
        assert (
            client.patch("/me", json={"currency": bad}, headers=_auth(tok)).status_code == 422
        ), bad


def test_bankroll_csv_export(client):
    tok = _signup(client, "pr6@x.com")
    client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "Home game", "net": 5000},
        headers=_auth(tok),
    )
    client.post(
        "/me/entries",
        json={"played_on": "2026-06-08", "location": "The garage", "net": -2000},
        headers=_auth(tok),
    )
    r = client.get("/me/bankroll/export.csv", headers=_auth(tok))
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    lines = r.text.strip().splitlines()
    assert lines[0] == "Date,Night,Location,Source,Net,Running total,Currency"
    # oldest first, with a running total: 50.00 then 50 - 20 = 30.00
    assert "Home game" in lines[1] and "50.00" in lines[1]
    assert "30.00" in lines[2]


def test_bankroll_csv_export_requires_auth(client):
    assert client.get("/me/bankroll/export.csv").status_code == 401


def test_bankroll_csv_escapes_formula_injection(client):
    tok = _signup(client, "pr8@x.com")
    client.post(
        "/me/entries",
        json={"played_on": "2026-06-01", "location": "=SUM(A1:A9)", "net": 1000},
        headers=_auth(tok),
    )
    r = client.get("/me/bankroll/export.csv", headers=_auth(tok))
    assert "'=SUM(A1:A9)" in r.text  # neutralized as text, not a live formula
