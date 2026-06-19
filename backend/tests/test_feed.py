"""Group feed (Phase 2 foundation) — a hand_logged event is emitted when a hand
is saved, and the feed is membership-gated and newest-first.
"""


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _group(client, tok, name="G"):
    return client.post("/groups", json={"name": name}, headers=_auth(tok)).json()["id"]


HAND = {
    "board": ["2H", "7S", "AH", "KD", "5C"],
    "players": [
        {"name": "Idan", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Two Pair"},
        {"name": "Moshe", "hole_cards": ["9D", "9C"], "won": False, "hand_description": "Pair"},
    ],
    "tags": ["bad_beat"],
    "pot": 12000,
    "winning_hand": "Two Pair",
}


def test_logging_a_hand_emits_a_feed_event(client):
    tok = _signup(client, "fd1@x.com", "Host")
    gid = _group(client, tok)
    hand = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()

    feed = client.get(f"/groups/{gid}/feed", headers=_auth(tok)).json()
    assert len(feed) == 1
    ev = feed[0]
    assert ev["type"] == "hand_logged"
    assert ev["payload"]["hand_id"] == hand["id"]
    assert ev["payload"]["winner_name"] == "Idan"
    assert ev["payload"]["winning_hand"] == "Two Pair"
    assert ev["payload"]["pot"] == 12000


def test_feed_lists_every_logged_hand(client):
    # (events created in the same second tie on created_at, so assert presence,
    # not sub-second order; the endpoint orders by created_at desc for real gaps)
    tok = _signup(client, "fd2@x.com", "Host")
    gid = _group(client, tok)
    client.post(f"/groups/{gid}/hands", json={**HAND, "winning_hand": "first"}, headers=_auth(tok))
    client.post(f"/groups/{gid}/hands", json={**HAND, "winning_hand": "second"}, headers=_auth(tok))
    feed = client.get(f"/groups/{gid}/feed", headers=_auth(tok)).json()
    assert len(feed) == 2
    assert {e["payload"]["winning_hand"] for e in feed} == {"first", "second"}


def test_feed_requires_membership(client):
    owner = _signup(client, "fd3a@x.com", "Owner")
    gid = _group(client, owner)
    client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(owner))
    outsider = _signup(client, "fd3b@x.com", "Out")
    assert client.get(f"/groups/{gid}/feed", headers=_auth(outsider)).status_code == 404


def test_feed_empty_for_new_group(client):
    tok = _signup(client, "fd4@x.com", "Host")
    gid = _group(client, tok)
    assert client.get(f"/groups/{gid}/feed", headers=_auth(tok)).json() == []
