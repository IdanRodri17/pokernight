"""Planned games: scheduling, answers, who may change what, and starting to play."""
from datetime import UTC, datetime, timedelta

import pytest

from app.routers import game_nights


def _signup(client, email, name):
    r = client.post(
        "/auth/signup",
        json={"email": email, "password": "password123", "display_name": name},
    )
    return r.json()["access_token"]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def _in(hours):
    return (datetime.now(UTC) + timedelta(hours=hours)).isoformat()


@pytest.fixture()
def table(client):
    """A group with a host, a member and a guest, and someone who isn't in it."""
    host = _signup(client, "idan@example.com", "Idan")
    group = client.post("/groups", json={"name": "Thursday"}, headers=_auth(host)).json()
    member = _signup(client, "dana@example.com", "Dana")
    client.post(
        "/groups/join", json={"invite_code": group["invite_code"]}, headers=_auth(member)
    )
    guest = client.post(
        f"/groups/{group['id']}/members/guest",
        json={"display_name": "Moshe"},
        headers=_auth(host),
    ).json()
    return {
        "url": f"/groups/{group['id']}/game-nights",
        "group_id": group["id"],
        "host": _auth(host),
        "member": _auth(member),
        "guest_id": guest["user_id"],
        "outsider": _auth(_signup(client, "noa@example.com", "Noa")),
    }


def _plan(client, table, who="host", **changes):
    body = {"starts_at": _in(48), "location": "Dana's place", "notes": "Bring chips"} | changes
    r = client.post(table["url"], json=body, headers=table[who])
    assert r.status_code == 201, r.text
    return r.json()


def _answers(night):
    return {p["display_name"]: p["answer"] for p in night["players"]}


def test_planning_a_game_shows_it_to_the_group(client, table):
    night = _plan(client, table)
    assert night["location"] == "Dana's place"
    assert night["notes"] == "Bring chips"
    # Whoever plans it is in; everyone else still has to say.
    assert _answers(night) == {"Idan": "going", "Dana": None, "Moshe": None}

    listed = client.get(table["url"], headers=table["member"]).json()
    assert [n["id"] for n in listed] == [night["id"]]
    assert listed[0]["can_edit"] is False


def test_a_time_keeps_its_timezone(client, table):
    night = _plan(client, table, starts_at="2099-01-07T20:30:00+02:00")
    assert datetime.fromisoformat(night["starts_at"]) == datetime(
        2099, 1, 7, 18, 30, tzinfo=UTC
    )


def test_a_game_needs_a_time_in_the_future(client, table):
    past = client.post(table["url"], json={"starts_at": _in(-1)}, headers=table["host"])
    assert past.status_code == 422
    assert past.json()["detail"] == "Pick a time in the future"
    # Without a timezone nobody knows which 20:30 is meant.
    naive = {"starts_at": "2099-01-07T20:30:00"}
    assert client.post(table["url"], json=naive, headers=table["host"]).status_code == 422


def test_players_answer_and_change_their_mind(client, table):
    night = _plan(client, table)
    url = f"/game-nights/{night['id']}/answer"
    r = client.put(url, json={"answer": "maybe"}, headers=table["member"])
    assert _answers(r.json())["Dana"] == "maybe"
    r = client.put(url, json={"answer": "out"}, headers=table["member"])
    assert _answers(r.json()) == {"Idan": "going", "Dana": "out", "Moshe": None}
    r = client.put(url, json={"answer": "perhaps"}, headers=table["member"])
    assert r.status_code == 422


def test_only_the_host_answers_for_someone_else(client, table):
    night = _plan(client, table)
    url = f"/game-nights/{night['id']}/answer"
    for_guest = {"answer": "going", "user_id": table["guest_id"]}
    assert client.put(url, json=for_guest, headers=table["member"]).status_code == 403
    r = client.put(url, json=for_guest, headers=table["host"])
    assert _answers(r.json())["Moshe"] == "going"

    outsider = client.get("/auth/me", headers=table["outsider"]).json()["id"]
    for_outsider = {"answer": "going", "user_id": outsider}
    assert client.put(url, json=for_outsider, headers=table["host"]).status_code == 404


def test_the_host_or_the_planner_can_change_or_cancel(client, table):
    night = _plan(client, table, who="member")
    url = f"/game-nights/{night['id']}"
    moved = {"starts_at": _in(72), "location": None}
    for who in ("member", "host"):
        r = client.put(url, json=moved, headers=table[who])
        assert r.status_code == 200
        assert r.json()["location"] is None
    assert client.delete(url, headers=table["host"]).status_code == 204
    assert client.get(table["url"], headers=table["host"]).json() == []

    by_host = _plan(client, table)
    url = f"/game-nights/{by_host['id']}"
    assert client.put(url, json=moved, headers=table["member"]).status_code == 403
    assert client.delete(url, headers=table["member"]).status_code == 403


def test_outsiders_see_nothing(client, table):
    night = _plan(client, table)
    url, who = f"/game-nights/{night['id']}", {"headers": table["outsider"]}
    body = {"starts_at": _in(48)}
    for r in (
        client.get(table["url"], **who),
        client.post(table["url"], json=body, **who),
        client.get(url, **who),
        client.put(url, json=body, **who),
        client.delete(url, **who),
        client.put(f"{url}/answer", json={"answer": "going"}, **who),
        client.post(f"{url}/start", json={"played_on": "2099-01-07"}, **who),
    ):
        assert r.status_code == 404


def test_starting_turns_the_plan_into_one_session(client, table):
    night = _plan(client, table)
    url = f"/game-nights/{night['id']}"
    start = {"played_on": "2099-01-07"}
    first = client.post(f"{url}/start", json=start, headers=table["member"]).json()
    second = client.post(f"{url}/start", json=start, headers=table["host"]).json()
    assert first == second  # two phones, one session

    session = client.get(f"/sessions/{first['session_id']}", headers=table["host"]).json()
    assert session["played_on"] == "2099-01-07"
    assert session["location"] == "Dana's place"
    assert session["status"] == "open"

    assert client.get(table["url"], headers=table["host"]).json() == []
    assert client.delete(url, headers=table["host"]).status_code == 409


def _clock(monkeypatch, hours):
    """Let the API believe it is this many hours later."""

    class Later(datetime):
        @classmethod
        def now(cls, tz=None):
            return super().now(tz) + timedelta(hours=hours)

    monkeypatch.setattr(game_nights, "datetime", Later)


def test_a_game_stays_listed_through_the_evening(client, table, monkeypatch):
    night = _plan(client, table, starts_at=_in(1))
    _clock(monkeypatch, hours=5)
    assert len(client.get(table["url"], headers=table["host"]).json()) == 1

    # It has begun: the place can still be corrected, the time can't move to the past.
    url = f"/game-nights/{night['id']}"
    fix = {"starts_at": night["starts_at"], "location": "Omer's place"}
    assert client.put(url, json=fix, headers=table["host"]).json()["location"] == "Omer's place"
    earlier = {"starts_at": _in(0.5)}
    assert client.put(url, json=earlier, headers=table["host"]).status_code == 422

    _clock(monkeypatch, hours=14)
    assert client.get(table["url"], headers=table["host"]).json() == []


def test_the_next_game_comes_first(client, table):
    later, sooner = _plan(client, table, starts_at=_in(200)), _plan(client, table)
    listed = client.get(table["url"], headers=table["host"]).json()
    assert [n["id"] for n in listed] == [sooner["id"], later["id"]]
