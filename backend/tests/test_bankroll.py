"""My Bankroll aggregation (Phase 1B.2).

Pure unit tests for the fold (app.services.bankroll.aggregate) plus HTTP tests
proving GET /me/bankroll unions manual entries with closed group-session nets
without double-counting. Money is integer minor units.
"""
import uuid
from datetime import date

from app.services.bankroll import (
    SOURCE_GROUP,
    SOURCE_MANUAL,
    BankrollResult,
    aggregate,
)

# --- pure aggregation ---


def _r(played_on, location, net, source=SOURCE_MANUAL, duration_min=None):
    return BankrollResult(played_on, location, net, source, uuid.uuid4(), duration_min)


def test_aggregate_empty():
    s = aggregate([])
    assert s.total_net == 0
    assert s.sessions_count == 0
    assert s.win_rate is None
    assert s.avg_session is None
    assert s.biggest_win is None and s.biggest_loss is None
    assert s.hours is None and s.hourly_rate is None
    assert s.by_location == [] and s.series == [] and s.timeline == []


def test_aggregate_totals_winrate_and_extremes():
    results = [
        _r(date(2026, 1, 1), "Moshe's", 10000),
        _r(date(2026, 2, 1), "Amanda's", -4000),
        _r(date(2026, 3, 1), "Moshe's", 2000),
    ]
    s = aggregate(results)
    assert s.total_net == 8000
    assert s.sessions_count == 3
    assert s.win_rate == round(2 / 3, 4)
    assert s.avg_session == round(8000 / 3)
    assert s.biggest_win == 10000
    assert s.biggest_loss == -4000


def test_aggregate_biggest_is_none_without_a_win_or_a_loss():
    losing = aggregate([_r(date(2026, 1, 1), "X", -100), _r(date(2026, 1, 2), "X", -200)])
    assert losing.biggest_win is None
    assert losing.biggest_loss == -200
    winning = aggregate([_r(date(2026, 1, 1), "X", 100)])
    assert winning.biggest_loss is None
    assert winning.biggest_win == 100


def test_aggregate_by_location_groups_and_sorts():
    results = [
        _r(date(2026, 1, 1), "Moshe's", 10000),
        _r(date(2026, 2, 1), "Moshe's", 2000),
        _r(date(2026, 3, 1), "Amanda's", -4000),
    ]
    s = aggregate(results)
    by = {loc.location: (loc.net, loc.count) for loc in s.by_location}
    assert by["Moshe's"] == (12000, 2)
    assert by["Amanda's"] == (-4000, 1)
    assert s.by_location[0].location == "Moshe's"  # sorted by net desc


def test_aggregate_series_is_cumulative_by_date():
    results = [
        _r(date(2026, 3, 1), "X", 2000),
        _r(date(2026, 1, 1), "X", 10000),
        _r(date(2026, 2, 1), "X", -4000),
    ]
    s = aggregate(results)
    assert [(p.played_on, p.cumulative_net) for p in s.series] == [
        (date(2026, 1, 1), 10000),
        (date(2026, 2, 1), 6000),
        (date(2026, 3, 1), 8000),
    ]


def test_aggregate_series_collapses_same_date():
    results = [
        _r(date(2026, 1, 1), "X", 1000),
        _r(date(2026, 1, 1), "Y", 500),
        _r(date(2026, 2, 1), "X", -200),
    ]
    s = aggregate(results)
    assert [(p.played_on, p.cumulative_net) for p in s.series] == [
        (date(2026, 1, 1), 1500),
        (date(2026, 2, 1), 1300),
    ]


def test_aggregate_hours_and_hourly_rate_use_only_timed_games():
    results = [
        _r(date(2026, 1, 1), "X", 30000, duration_min=240),  # 4h, +300.00
        _r(date(2026, 2, 1), "Y", 6000, duration_min=120),  # 2h, +60.00
        _r(date(2026, 3, 1), "Z", 99999),  # untimed -> excluded from hours
    ]
    s = aggregate(results)
    assert s.hours == 6.0
    assert s.hourly_rate == 6000  # 36000 net over 6h
    assert s.total_net == 135999  # untimed game still counts toward total


def test_aggregate_hours_none_when_no_durations():
    s = aggregate([_r(date(2026, 1, 1), "X", 1000)])
    assert s.hours is None
    assert s.hourly_rate is None


def test_aggregate_timeline_newest_first_keeps_source():
    older = _r(date(2026, 1, 1), "Old", 100, source=SOURCE_MANUAL)
    newer = _r(date(2026, 6, 1), "New", 200, source=SOURCE_GROUP)
    s = aggregate([older, newer])
    assert [t.location for t in s.timeline] == ["New", "Old"]
    assert s.timeline[0].source == SOURCE_GROUP


def test_aggregate_breakeven_counts_as_a_session_but_not_a_win_or_loss():
    results = [
        _r(date(2026, 1, 1), "X", 1000),
        _r(date(2026, 2, 1), "Y", -400),
        _r(date(2026, 3, 1), "Z", 0),  # a flat night: neither win nor loss
    ]
    s = aggregate(results)
    assert s.sessions_count == 3  # the break-even night still counts as played
    assert s.win_rate == round(1 / 3, 4)  # but not toward wins
    assert s.biggest_win == 1000
    assert s.biggest_loss == -400
    assert s.total_net == 600


# --- HTTP: the two-source union ---


def _signup(client, email, name="U"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    ).json()["access_token"]


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _run_closed_session(client, host_tok, opp_id, gid, *, host_net, played_on=None, **details):
    """Balanced two-player session (host + a guest the host reports for), closed."""
    payload = dict(details)
    if played_on is not None:
        payload["played_on"] = played_on
    sid = client.post(f"/groups/{gid}/sessions", json=payload, headers=_auth(host_tok)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host_tok))
    client.post(
        f"/sessions/{sid}/buyins", json={"amount": 10000, "user_id": opp_id}, headers=_auth(host_tok)
    )
    client.put(f"/sessions/{sid}/cashout", json={"amount": 10000 + host_net}, headers=_auth(host_tok))
    client.put(
        f"/sessions/{sid}/cashout",
        json={"amount": 10000 - host_net, "user_id": opp_id},
        headers=_auth(host_tok),
    )
    assert client.post(f"/sessions/{sid}/close", headers=_auth(host_tok)).status_code == 200
    return sid


def _new_group(client, host_tok):
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host_tok)).json()["id"]
    guest_id = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "G2"}, headers=_auth(host_tok)
    ).json()["user_id"]
    return gid, guest_id


def test_bankroll_empty(client):
    host = _signup(client, "br0@x.com")
    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert b["range"] == "all"
    assert b["total_net"] == 0
    assert b["sessions_count"] == 0
    assert b["win_rate"] is None
    assert b["timeline"] == []


def test_bankroll_unions_manual_and_group_without_double_count(client):
    host = _signup(client, "br1@x.com", "Host")
    gid, guest_id = _new_group(client, host)

    _run_closed_session(client, host, guest_id, gid, host_net=5000, location="Dave's place")
    _run_closed_session(client, host, guest_id, gid, host_net=-2000, location="Dave's place")
    client.post(
        "/me/entries",
        json={"played_on": "2026-05-01", "location": "Moshe's", "net": 10000},
        headers=_auth(host),
    )
    client.post(
        "/me/entries",
        json={"played_on": "2026-05-02", "location": "Amanda's", "net": -3000},
        headers=_auth(host),
    )

    b = client.get("/me/bankroll", headers=_auth(host)).json()
    # group: 5000 + (-2000) = 3000; manual: 10000 + (-3000) = 7000; total 10000
    assert b["total_net"] == 10000
    assert b["sessions_count"] == 4  # 2 group + 2 manual, nothing duplicated

    locs = {loc["location"]: loc for loc in b["by_location"]}
    assert locs["Dave's place"]["net"] == 3000
    assert locs["Dave's place"]["count"] == 2  # both group sessions fold into one venue
    assert locs["Moshe's"]["net"] == 10000
    assert locs["Amanda's"]["net"] == -3000

    assert len(b["timeline"]) == 4
    assert sorted(t["source"] for t in b["timeline"]) == ["group", "group", "manual", "manual"]


def test_bankroll_excludes_open_group_sessions(client):
    host = _signup(client, "br2@x.com", "Host")
    gid = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()["id"]
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    client.post(f"/sessions/{sid}/buyins", json={"amount": 10000}, headers=_auth(host))
    client.put(f"/sessions/{sid}/cashout", json={"amount": 15000}, headers=_auth(host))
    # never closed -> not a result
    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert b["sessions_count"] == 0


def test_bankroll_does_not_see_another_users_group_results(client):
    host = _signup(client, "br3@x.com", "Host")
    gid, guest_id = _new_group(client, host)
    _run_closed_session(client, host, guest_id, gid, host_net=5000)
    # a different signed-in user with their own (empty) bankroll
    other = _signup(client, "br3other@x.com", "Other")
    b = client.get("/me/bankroll", headers=_auth(other)).json()
    assert b["sessions_count"] == 0
    assert b["total_net"] == 0


def test_bankroll_range_filters_both_sources(client):
    host = _signup(client, "br4@x.com", "Host")
    gid, guest_id = _new_group(client, host)
    today = date.today()
    _run_closed_session(client, host, guest_id, gid, host_net=1000, played_on=today.isoformat())
    _run_closed_session(
        client, host, guest_id, gid, host_net=200, played_on=date(today.year - 1, 6, 1).isoformat()
    )
    client.post(
        "/me/entries",
        json={"played_on": today.isoformat(), "location": "M", "net": 500},
        headers=_auth(host),
    )
    client.post(
        "/me/entries",
        json={"played_on": date(today.year - 1, 3, 1).isoformat(), "location": "M", "net": 40},
        headers=_auth(host),
    )

    all_b = client.get("/me/bankroll?range=all", headers=_auth(host)).json()
    year_b = client.get("/me/bankroll?range=year", headers=_auth(host)).json()
    assert all_b["total_net"] == 1740  # 1000 + 200 + 500 + 40
    assert all_b["sessions_count"] == 4
    assert year_b["total_net"] == 1500  # excludes both last-year results
    assert year_b["sessions_count"] == 2


def test_bankroll_group_net_subtracts_summed_buyins(client):
    # a rebuy night: the group net must subtract the SUM of buy-ins, not one row
    host = _signup(client, "br6@x.com", "Host")
    gid, guest_id = _new_group(client, host)
    sid = client.post(f"/groups/{gid}/sessions", json={}, headers=_auth(host)).json()["id"]
    for amt in (4000, 3000, 3000):  # host rebuys to 10000 total
        client.post(f"/sessions/{sid}/buyins", json={"amount": amt}, headers=_auth(host))
    client.post(
        f"/sessions/{sid}/buyins", json={"amount": 10000, "user_id": guest_id}, headers=_auth(host)
    )
    client.put(f"/sessions/{sid}/cashout", json={"amount": 13000}, headers=_auth(host))
    client.put(
        f"/sessions/{sid}/cashout", json={"amount": 7000, "user_id": guest_id}, headers=_auth(host)
    )
    assert client.post(f"/sessions/{sid}/close", headers=_auth(host)).status_code == 200

    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert b["sessions_count"] == 1
    assert b["total_net"] == 3000  # 13000 cash_out - 10000 summed buy-ins


def test_bankroll_untitled_group_session_uses_group_name(client):
    # an untitled group session shows the group's name, not a generic label
    host = _signup(client, "br11@x.com", "Host")
    g = client.post("/groups", json={"name": "Idan's group"}, headers=_auth(host)).json()
    gid = g["id"]
    guest_id = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "G2"}, headers=_auth(host)
    ).json()["user_id"]
    _run_closed_session(client, host, guest_id, gid, host_net=1000)  # no title

    b = client.get("/me/bankroll", headers=_auth(host)).json()
    locations = [loc["location"] for loc in b["by_location"]]
    assert "Idan's group" in locations
    assert "Group game" not in locations
    assert b["timeline"][0]["location"] == "Idan's group"


def test_bankroll_counts_a_night_with_a_title_at_its_table(client):
    host = _signup(client, "br12@x.com", "Host")
    gid, guest_id = _new_group(client, host)  # called "G"
    _run_closed_session(client, host, guest_id, gid, host_net=1000)
    _run_closed_session(client, host, guest_id, gid, host_net=500, title="Hanukkah special")

    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert b["by_location"] == [{"location": "G", "net": 1500, "count": 2}]
    assert {(t["title"], t["location"]) for t in b["timeline"]} == {
        (None, "G"),
        ("Hanukkah special", "G"),
    }
    assert {t["group_id"] for t in b["timeline"]} == {gid}
    csv = client.get("/me/bankroll/export.csv", headers=_auth(host)).text
    assert "Hanukkah special,G,group,5.00" in csv


def test_bankroll_hours_from_manual_duration(client):
    host = _signup(client, "br5@x.com")
    client.post(
        "/me/entries",
        json={
            "played_on": "2026-05-01",
            "location": "Casino",
            "buy_in": 20000,
            "cash_out": 50000,
            "duration_min": 300,
        },
        headers=_auth(host),
    )
    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert b["total_net"] == 30000
    assert b["hours"] == 5.0
    assert b["hourly_rate"] == 6000  # 30000 over 5h


def test_bankroll_member_who_did_not_play_sees_zero(client):
    # a group member who simply wasn't a player in a session must not inherit it
    host = _signup(client, "br7h@x.com", "Host")
    g = client.post("/groups", json={"name": "G"}, headers=_auth(host)).json()
    gid = g["id"]
    guest_id = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "G2"}, headers=_auth(host)
    ).json()["user_id"]
    member = _signup(client, "br7m@x.com", "Member")
    client.post("/groups/join", json={"invite_code": g["invite_code"]}, headers=_auth(member))

    _run_closed_session(client, host, guest_id, gid, host_net=5000)  # member is not a player

    member_b = client.get("/me/bankroll", headers=_auth(member)).json()
    assert member_b["sessions_count"] == 0
    assert member_b["total_net"] == 0
    host_b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert host_b["sessions_count"] == 1
    assert host_b["total_net"] == 5000


def test_bankroll_range_month(client):
    host = _signup(client, "br8@x.com", "Host")
    today = date.today()
    first_of_month = date(today.year, today.month, 1)
    client.post(
        "/me/entries",
        json={"played_on": first_of_month.isoformat(), "location": "M", "net": 1000},
        headers=_auth(host),
    )
    # same month a year ago -> excluded from both month and year
    client.post(
        "/me/entries",
        json={"played_on": date(today.year - 1, today.month, 1).isoformat(), "location": "M", "net": 50},
        headers=_auth(host),
    )
    month_b = client.get("/me/bankroll?range=month", headers=_auth(host)).json()
    assert month_b["total_net"] == 1000
    assert month_b["sessions_count"] == 1
    # outside January, a Jan-1 entry is in 'year' but excluded from 'month'
    if today.month > 1:
        client.post(
            "/me/entries",
            json={"played_on": date(today.year, 1, 1).isoformat(), "location": "M", "net": 7},
            headers=_auth(host),
        )
        assert client.get("/me/bankroll?range=month", headers=_auth(host)).json()["total_net"] == 1000
        assert client.get("/me/bankroll?range=year", headers=_auth(host)).json()["total_net"] == 1007


def test_bankroll_timeline_ref_ids_point_to_the_source_object(client):
    host = _signup(client, "br9@x.com", "Host")
    gid, guest_id = _new_group(client, host)
    sid = _run_closed_session(client, host, guest_id, gid, host_net=5000, title="Table 1")
    entry = client.post(
        "/me/entries",
        json={"played_on": "2026-05-01", "location": "Moshe's", "net": 100},
        headers=_auth(host),
    ).json()

    b = client.get("/me/bankroll", headers=_auth(host)).json()
    by_source = {t["source"]: t for t in b["timeline"]}
    assert by_source["manual"]["ref_id"] == entry["id"]  # manual -> entry id
    assert by_source["group"]["ref_id"] == sid  # group -> session id


def test_bankroll_series_collapses_manual_and_group_on_the_same_date(client):
    host = _signup(client, "br10@x.com", "Host")
    gid, guest_id = _new_group(client, host)
    today = date.today()
    _run_closed_session(client, host, guest_id, gid, host_net=1000, played_on=today.isoformat())
    client.post(
        "/me/entries",
        json={"played_on": today.isoformat(), "location": "M", "net": 500},
        headers=_auth(host),
    )
    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert len(b["series"]) == 1  # both same-date results fold into one point
    assert b["series"][0]["cumulative_net"] == 1500
    assert b["series"][0]["date"] == today.isoformat()


def test_bankroll_never_adds_up_different_currencies(client):
    host = _signup(client, "money@x.com", "Host")
    shekels, dana = _new_group(client, host)
    dollars = client.post(
        "/groups", json={"name": "Vegas", "currency": "USD"}, headers=_auth(host)
    ).json()["id"]
    omer = client.post(
        f"/groups/{dollars}/members/guest", json={"display_name": "Omer"}, headers=_auth(host)
    ).json()["user_id"]
    _run_closed_session(client, host, dana, shekels, host_net=5000)
    _run_closed_session(client, host, omer, dollars, host_net=-2000)
    client.post(
        "/me/entries",
        json={"played_on": "2026-05-01", "location": "Moshe's", "net": 100},
        headers=_auth(host),
    )

    mine = client.get("/me/bankroll", headers=_auth(host)).json()
    assert (mine["currency"], mine["total_net"], mine["sessions_count"]) == ("ILS", 5100, 2)
    assert mine["currencies"] == ["ILS", "USD"]  # the player's own first
    other = client.get("/me/bankroll?currency=USD", headers=_auth(host)).json()
    assert (other["currency"], other["total_net"], other["sessions_count"]) == ("USD", -2000, 1)
    csv = client.get("/me/bankroll/export.csv?currency=USD", headers=_auth(host)).text
    assert len(csv.splitlines()) == 2 and "-20.00,-20.00,USD" in csv


def test_bankroll_opens_on_the_currency_the_player_plays_in(client):
    host = _signup(client, "abroad@x.com", "Host")
    gid = client.post("/groups", json={"name": "V", "currency": "USD"}, headers=_auth(host)).json()["id"]
    guest = client.post(
        f"/groups/{gid}/members/guest", json={"display_name": "G"}, headers=_auth(host)
    ).json()["user_id"]
    _run_closed_session(client, host, guest, gid, host_net=700)
    b = client.get("/me/bankroll", headers=_auth(host)).json()
    assert (b["currency"], b["total_net"], b["currencies"]) == ("USD", 700, ["USD"])
