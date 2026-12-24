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


def _me(client, tok):
    return client.get("/auth/me", headers=_auth(tok)).json()["id"]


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
    assert ev["payload"]["winners"] == [{"user_id": None, "display_name": "Idan"}]
    assert ev["payload"]["winning_hand"] == "Two Pair"
    assert ev["payload"]["pot"] == 12000


def test_a_split_pot_names_everyone_who_won(client):
    tok = _signup(client, "fd5@x.com", "Host")
    gid = _group(client, tok)
    dana = _guest(client, tok, gid, "Dana")
    players = [
        {"name": "Idan", "hole_cards": ["AS", "KS"], "won": True},
        {"name": "Moshe", "hole_cards": ["9D", "9C"], "won": False},
        {"name": "Dana", "hole_cards": ["AC", "KC"], "won": True, "user_id": dana},
    ]
    client.post(f"/groups/{gid}/hands", json={**HAND, "players": players}, headers=_auth(tok))
    (event,) = _feed(client, tok, gid)
    assert event["payload"]["winners"] == [
        {"user_id": None, "display_name": "Idan"},
        {"user_id": dana, "display_name": "Dana"},
    ]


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


# --- Session results ---


def _guest(client, tok, gid, name):
    return client.post(
        f"/groups/{gid}/members/guest", json={"display_name": name}, headers=_auth(tok)
    ).json()["user_id"]


def _night(client, tok, gid, results, override=False):
    """Play and close a night. `results`: (user id or None for me, bought, cashed out)."""
    sid = client.post(
        f"/groups/{gid}/sessions", json={"played_on": "2026-12-24"}, headers=_auth(tok)
    ).json()["id"]
    for user_id, bought, cashed_out in results:
        who = {"user_id": user_id}
        buy_in = {"amount": bought, **who}
        client.post(f"/sessions/{sid}/buyins", json=buy_in, headers=_auth(tok))
        if cashed_out is not None:
            cash_out = {"amount": cashed_out, **who}
            client.put(f"/sessions/{sid}/cashout", json=cash_out, headers=_auth(tok))
    r = client.post(
        f"/sessions/{sid}/close", params={"override": override}, headers=_auth(tok)
    )
    return sid, r.status_code


def _feed(client, tok, gid, **params):
    return client.get(f"/groups/{gid}/feed", params=params, headers=_auth(tok)).json()


def test_closing_a_night_posts_the_winner(client):
    tok = _signup(client, "sr1@x.com", "Idan")
    gid = _group(client, tok)
    dana, omer = _guest(client, tok, gid, "Dana"), _guest(client, tok, gid, "Omer")
    sid, _ = _night(
        client, tok, gid, [(None, 10000, 19000), (dana, 10000, 4000), (omer, 10000, 7000)]
    )
    (event,) = _feed(client, tok, gid)
    assert event["type"] == "session_result"
    assert event["payload"] == {
        "session_id": sid,
        "played_on": "2026-12-24",
        "winners": [{"user_id": _me(client, tok), "display_name": "Idan"}],
        "won": 9000,
        "players": 3,
        "buy_ins": 30000,
    }


def test_ties_and_even_nights(client):
    tok = _signup(client, "sr2@x.com", "Dan")
    gid = _group(client, tok)
    # Another Dan: two players may share a name.
    dan, noa = _guest(client, tok, gid, "Dan"), _guest(client, tok, gid, "Noa")
    _night(client, tok, gid, [(None, 5000, 7000), (dan, 5000, 7000), (noa, 5000, 1000)])
    (tie,) = _feed(client, tok, gid)
    assert {w["user_id"] for w in tie["payload"]["winners"]} == {_me(client, tok), dan}
    assert {w["display_name"] for w in tie["payload"]["winners"]} == {"Dan"}
    assert tie["payload"]["won"] == 2000
    assert tie["payload"]["players"] == 3

    gid = _group(client, tok)
    _night(client, tok, gid, [(None, 5000, 5000)])
    (even,) = _feed(client, tok, gid)
    assert (even["payload"]["winners"], even["payload"]["won"]) == ([], 0)


def test_no_result_until_there_is_one(client):
    tok = _signup(client, "sr3@x.com", "Idan")
    gid = _group(client, tok)
    _, status = _night(client, tok, gid, [(None, 5000, 9000)])  # doesn't balance
    assert status == 409
    assert _feed(client, tok, gid) == []
    # Closed anyway, but nobody was cashed out: nothing to tell.
    _, status = _night(client, tok, gid, [(None, 5000, None)], override=True)
    assert status == 200
    assert _feed(client, tok, gid) == []


# --- Reactions and comments ---


def _event_with_two_members(client, prefix):
    host = _signup(client, f"{prefix}-host@x.com", "Idan")
    group = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, f"{prefix}-member@x.com", "Dana")
    client.post(
        "/groups/join", json={"invite_code": group["invite_code"]}, headers=_auth(member)
    )
    client.post(f"/groups/{group['id']}/hands", json=HAND, headers=_auth(host))
    (event,) = _feed(client, host, group["id"])
    return host, member, group["id"], event["id"]


def test_one_of_each_emoji_per_person(client):
    host, member, gid, eid = _event_with_two_members(client, "re1")
    url = f"/feed/{eid}/reactions"
    for tok, emoji in ((host, "🔥"), (host, "🔥"), (member, "🔥"), (host, "😂")):
        r = client.post(url, json={"emoji": emoji}, headers=_auth(tok))
        assert r.status_code == 200
    (seen_by_member,) = _feed(client, member, gid)
    assert [(x["emoji"], x["count"], x["mine"] is not None) for x in seen_by_member["reactions"]] == [
        ("🔥", 2, True),
        ("😂", 1, False),
    ]

    fire = seen_by_member["reactions"][0]["mine"]
    assert client.delete(f"{url}/{fire}", headers=_auth(host)).status_code == 404  # not theirs
    left = client.delete(f"{url}/{fire}", headers=_auth(member)).json()["reactions"]
    assert [(x["emoji"], x["count"]) for x in left] == [("🔥", 1), ("😂", 1)]
    assert client.post(url, json={"emoji": "🥔"}, headers=_auth(host)).status_code == 422


def test_comments_in_order_and_who_can_delete(client):
    host, member, gid, eid = _event_with_two_members(client, "co1")
    url = f"/feed/{eid}/comments"
    first = client.post(url, json={"text": "  What a river!  "}, headers=_auth(member)).json()
    second = client.post(url, json={"text": "Lucky"}, headers=_auth(host)).json()
    thread = client.get(url, headers=_auth(member)).json()
    assert {(c["user_id"], c["display_name"], c["text"], c["can_delete"]) for c in thread} == {
        (_me(client, member), "Dana", "What a river!", True),
        (_me(client, host), "Idan", "Lucky", False),
    }
    assert _feed(client, host, gid)[0]["comments"] == 2
    for text in ("", "   ", "x" * 501):
        assert client.post(url, json={"text": text}, headers=_auth(host)).status_code == 422

    assert client.delete(f"{url}/{second['id']}", headers=_auth(member)).status_code == 403
    assert client.delete(f"{url}/{first['id']}", headers=_auth(host)).status_code == 204
    assert [c["text"] for c in client.get(url, headers=_auth(host)).json()] == ["Lucky"]


def test_reactions_and_comments_are_for_members(client):
    host, _, gid, eid = _event_with_two_members(client, "me1")
    comment = client.post(
        f"/feed/{eid}/comments", json={"text": "Hi"}, headers=_auth(host)
    ).json()
    who = {"headers": _auth(_signup(client, "me1-out@x.com", "Out"))}
    for r in (
        client.post(f"/feed/{eid}/reactions", json={"emoji": "🔥"}, **who),
        client.delete(f"/feed/{eid}/reactions/{comment['id']}", **who),
        client.get(f"/feed/{eid}/comments", **who),
        client.post(f"/feed/{eid}/comments", json={"text": "Hi"}, **who),
        client.delete(f"/feed/{eid}/comments/{comment['id']}", **who),
        client.get(f"/groups/{gid}/feed", params={"cursor": eid}, **who),
    ):
        assert r.status_code == 404


def test_pages_show_every_event_once(client):
    # All seven land in the same second, the hard case for paging by time.
    tok = _signup(client, "pa1@x.com", "Host")
    gid = _group(client, tok)
    for i in range(7):
        client.post(f"/groups/{gid}/hands", json={**HAND, "pot": i}, headers=_auth(tok))
    pages, cursor = [], {}
    for _ in range(4):
        page = [event["id"] for event in _feed(client, tok, gid, limit=3, **cursor)]
        pages.append(page)
        cursor = {"cursor": page[-1]} if page else cursor
    assert [len(page) for page in pages] == [3, 3, 1, 0]
    assert sum(pages, []) == [event["id"] for event in _feed(client, tok, gid)]
