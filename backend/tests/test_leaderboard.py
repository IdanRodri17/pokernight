"""Leaderboard + head-to-head endpoints (Phase 1, Step 7), driven over HTTP.

Mirrors the test_sessions.py harness: build a world via signup/create/join, run
balanced two-player sessions to close, then aggregate. Money is integer minor
units everywhere.
"""
import uuid
from datetime import date


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _members(client, gid, tok):
    """display_name -> user_id for the group's members."""
    body = client.get(f"/groups/{gid}", headers=_auth(tok)).json()
    return {m["display_name"]: m["user_id"] for m in body["members"]}


def _run_session(
    client,
    host_tok,
    member_tok,
    gid,
    *,
    host_net,
    host_buyins=(10000,),
    member_buyins=(10000,),
    played_on=None,
):
    """Run a balanced two-player session to a clean close. host_net is signed;
    the member nets the inverse. Returns the session id."""
    payload = {}
    if played_on is not None:
        payload["played_on"] = played_on.isoformat()
    sid = client.post(
        f"/groups/{gid}/sessions", json=payload, headers=_auth(host_tok)
    ).json()["id"]
    for amt in host_buyins:
        client.post(f"/sessions/{sid}/buyins", json={"amount": amt}, headers=_auth(host_tok))
    for amt in member_buyins:
        client.post(f"/sessions/{sid}/buyins", json={"amount": amt}, headers=_auth(member_tok))
    host_total = sum(host_buyins)
    member_total = sum(member_buyins)
    client.put(
        f"/sessions/{sid}/cashout",
        json={"amount": host_total + host_net},
        headers=_auth(host_tok),
    )
    client.put(
        f"/sessions/{sid}/cashout",
        json={"amount": member_total - host_net},
        headers=_auth(member_tok),
    )
    r = client.post(f"/sessions/{sid}/close", headers=_auth(host_tok))
    assert r.status_code == 200, r.text
    return sid


def _two_player_group(client, prefix):
    host = _signup(client, f"{prefix}h@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    member = _signup(client, f"{prefix}m@x.com", "Mem")
    client.post(
        "/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member)
    )
    return host, member, g["id"]


def _entry(board, name):
    return next(e for e in board["entries"] if e["display_name"] == name)


# --- leaderboard aggregation ---


def test_leaderboard_basic_stats(client):
    host, member, gid = _two_player_group(client, "lb1")
    _run_session(client, host, member, gid, host_net=5000)
    _run_session(client, host, member, gid, host_net=3000)

    board = client.get(f"/groups/{gid}/leaderboard", headers=_auth(host)).json()
    assert board["currency"] == "ILS"
    assert board["range"] == "all"
    # sorted by net descending -> the host leads
    assert [e["display_name"] for e in board["entries"]] == ["Host", "Mem"]

    h = _entry(board, "Host")
    assert h["net_profit"] == 8000
    assert h["sessions_played"] == 2
    assert h["wins"] == 2
    assert h["win_rate"] == 1.0
    assert h["biggest_night"] == 5000
    assert h["total_buy_in_volume"] == 20000
    assert h["most_rebuys"] == 0
    assert h["current_streak"] == 2
    assert h["is_me"] is True

    m = _entry(board, "Mem")
    assert m["net_profit"] == -8000
    assert m["wins"] == 0
    assert m["win_rate"] == 0.0
    assert m["biggest_night"] == -3000  # MAX(net): least-bad night
    assert m["current_streak"] == -2
    assert m["is_me"] is False


def test_leaderboard_most_rebuys(client):
    host, member, gid = _two_player_group(client, "lb2")
    # host buys in three times (two rebuys); member once
    _run_session(
        client,
        host,
        member,
        gid,
        host_net=1000,
        host_buyins=(4000, 3000, 3000),
        member_buyins=(10000,),
    )
    board = client.get(f"/groups/{gid}/leaderboard", headers=_auth(host)).json()
    assert _entry(board, "Host")["most_rebuys"] == 2
    assert _entry(board, "Host")["total_buy_in_volume"] == 10000
    assert _entry(board, "Mem")["most_rebuys"] == 0


def test_leaderboard_range_filters_on_played_on(client):
    host, member, gid = _two_player_group(client, "lb3")
    today = date.today()
    _run_session(client, host, member, gid, host_net=1000, played_on=today)
    _run_session(client, host, member, gid, host_net=200, played_on=date(today.year, 1, 1))
    _run_session(
        client, host, member, gid, host_net=30, played_on=date(today.year - 1, 6, 1)
    )

    all_b = client.get(f"/groups/{gid}/leaderboard?range=all", headers=_auth(host)).json()
    year_b = client.get(f"/groups/{gid}/leaderboard?range=year", headers=_auth(host)).json()
    month_b = client.get(f"/groups/{gid}/leaderboard?range=month", headers=_auth(host)).json()

    assert _entry(all_b, "Host")["net_profit"] == 1230
    assert _entry(year_b, "Host")["net_profit"] == 1200  # excludes last year
    # 'month' excludes last year always; excludes the Jan-1 game unless today is January
    expected_month = 1200 if today.month == 1 else 1000
    assert _entry(month_b, "Host")["net_profit"] == expected_month


def test_leaderboard_excludes_open_sessions(client):
    host, member, gid = _two_player_group(client, "lb4")
    # an in-progress session with reported numbers but never closed
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 15000}, headers=_auth(host))

    board = client.get(f"/groups/{gid}/leaderboard", headers=_auth(host)).json()
    assert board["entries"] == []


def test_leaderboard_requires_membership(client):
    host, member, gid = _two_player_group(client, "lb5")
    outsider = _signup(client, "lb5out@x.com", "Out")
    r = client.get(f"/groups/{gid}/leaderboard", headers=_auth(outsider))
    assert r.status_code == 404


# --- head-to-head ---


def test_headtohead_net_flow_both_directions(client):
    host, member, gid = _two_player_group(client, "h2h1")
    _run_session(client, host, member, gid, host_net=5000)
    _run_session(client, host, member, gid, host_net=3000)
    ids = _members(client, gid, host)

    a_host = client.get(
        f"/groups/{gid}/headtohead?a={ids['Host']}&b={ids['Mem']}", headers=_auth(host)
    ).json()
    assert a_host["b_paid_a"] == 8000  # the member paid the host
    assert a_host["a_paid_b"] == 0
    assert a_host["net"] == 8000  # host is up 8000 on the member
    assert a_host["settlement_count"] == 2
    assert a_host["player_a"]["display_name"] == "Host"

    # swapping the players flips the sign
    a_member = client.get(
        f"/groups/{gid}/headtohead?a={ids['Mem']}&b={ids['Host']}", headers=_auth(host)
    ).json()
    assert a_member["a_paid_b"] == 8000
    assert a_member["b_paid_a"] == 0
    assert a_member["net"] == -8000


def test_headtohead_range_filter(client):
    host, member, gid = _two_player_group(client, "h2h2")
    today = date.today()
    _run_session(client, host, member, gid, host_net=1000, played_on=today)
    _run_session(
        client, host, member, gid, host_net=30, played_on=date(today.year - 1, 6, 1)
    )
    ids = _members(client, gid, host)
    base = f"/groups/{gid}/headtohead?a={ids['Host']}&b={ids['Mem']}"

    assert client.get(f"{base}&range=all", headers=_auth(host)).json()["net"] == 1030
    assert client.get(f"{base}&range=year", headers=_auth(host)).json()["net"] == 1000


def test_headtohead_same_player_rejected(client):
    host, member, gid = _two_player_group(client, "h2h3")
    ids = _members(client, gid, host)
    r = client.get(
        f"/groups/{gid}/headtohead?a={ids['Host']}&b={ids['Host']}", headers=_auth(host)
    )
    assert r.status_code == 422


def test_headtohead_unknown_player_404(client):
    host, member, gid = _two_player_group(client, "h2h4")
    ids = _members(client, gid, host)
    stranger = uuid.uuid4()
    r = client.get(
        f"/groups/{gid}/headtohead?a={ids['Host']}&b={stranger}", headers=_auth(host)
    )
    assert r.status_code == 404


def test_headtohead_requires_membership(client):
    host, member, gid = _two_player_group(client, "h2h5")
    ids = _members(client, gid, host)
    outsider = _signup(client, "h2h5out@x.com", "Out")
    r = client.get(
        f"/groups/{gid}/headtohead?a={ids['Host']}&b={ids['Mem']}",
        headers=_auth(outsider),
    )
    assert r.status_code == 404


def test_headtohead_zero_when_two_players_never_settled(client):
    # Three players; Mem and the guest never share a settled session, so their
    # head-to-head is the empty/identity case: everything zero, both resolved.
    host, member, gid = _two_player_group(client, "h2h6")
    guest = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "Solo"}, headers=_auth(host)
    ).json()
    guest_id = guest["user_id"]
    _run_session(client, host, member, gid, host_net=1000)  # Host vs Mem
    # a separate night: Host vs the guest (host reports for the guest)
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 5000}, headers=_auth(host))
    client.post(
        f"/sessions/{sid}/buyins", json={"amount": 5000, "user_id": guest_id}, headers=_auth(host)
    )
    client.put(f"/sessions/{sid}/cashout", json={"amount": 6000}, headers=_auth(host))
    client.put(
        f"/sessions/{sid}/cashout", json={"amount": 4000, "user_id": guest_id}, headers=_auth(host)
    )
    assert client.post(f"/sessions/{sid}/close", headers=_auth(host)).status_code == 200

    ids = _members(client, gid, host)
    h = client.get(
        f"/groups/{gid}/headtohead?a={ids['Mem']}&b={guest_id}", headers=_auth(host)
    ).json()
    assert h["net"] == 0
    assert h["a_paid_b"] == 0
    assert h["b_paid_a"] == 0
    assert h["settlement_count"] == 0
    assert h["player_a"]["display_name"] == "Mem"
    assert h["player_b"]["display_name"] == "Solo"


# --- regression guards for subtle aggregation behavior ---


def test_leaderboard_streak_counts_only_the_latest_run(client):
    # Exercises the router's newest-first ordering feeding current_streak: an older
    # win then a newer loss must yield a 1-game losing streak (not a 2-game win).
    host, member, gid = _two_player_group(client, "lb6")
    today = date.today()
    _run_session(client, host, member, gid, host_net=500, played_on=date(today.year - 1, 1, 1))
    _run_session(client, host, member, gid, host_net=-700, played_on=today)

    board = client.get(f"/groups/{gid}/leaderboard", headers=_auth(host)).json()
    assert _entry(board, "Host")["current_streak"] == -1  # newest night was a loss
    assert _entry(board, "Mem")["current_streak"] == 1  # newest night was a win for Mem


def test_leaderboard_includes_guest_player(client):
    host = _signup(client, "lb7h@x.com", "Host")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    guest = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "Ghosty"}, headers=_auth(host)
    ).json()
    guest_id = guest["user_id"]
    # the host reports for both themselves and the guest
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.post(
        f"/sessions/{sid}/buyins", json={"amount": 10000, "user_id": guest_id}, headers=_auth(host)
    )
    client.put(f"/sessions/{sid}/cashout", json={"amount": 13000}, headers=_auth(host))
    client.put(
        f"/sessions/{sid}/cashout", json={"amount": 7000, "user_id": guest_id}, headers=_auth(host)
    )
    assert client.post(f"/sessions/{sid}/close", headers=_auth(host)).status_code == 200

    board = client.get(f"/groups/{gid}/leaderboard", headers=_auth(host)).json()
    assert _entry(board, "Ghosty")["is_guest"] is True
    assert _entry(board, "Ghosty")["net_profit"] == -3000
    assert _entry(board, "Host")["is_guest"] is False
    assert _entry(board, "Host")["net_profit"] == 3000


def test_leaderboard_skips_unreported_player_on_override_close(client):
    # A session closed with override can leave a player with no cash-out. That
    # player must be skipped (not counted as a buy-in-sized loss), while the
    # reporting player still appears.
    host, member, gid = _two_player_group(client, "lb8")
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(member))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 10000}, headers=_auth(host))
    # the member never reports a cash-out
    assert (
        client.post(f"/sessions/{sid}/close?override=true", headers=_auth(host)).status_code == 200
    )

    board = client.get(f"/groups/{gid}/leaderboard", headers=_auth(host)).json()
    names = [e["display_name"] for e in board["entries"]]
    assert names == ["Host"]  # Mem (null cash-out) is skipped entirely
    h = _entry(board, "Host")
    assert h["sessions_played"] == 1
    assert h["net_profit"] == 0
