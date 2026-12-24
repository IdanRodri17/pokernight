"""Looking around without signing up."""
from contextlib import closing, contextmanager
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.exc import OperationalError

from app import demo as command
from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.models.password_reset import PasswordReset
from app.models.user import User
from app.routers import demo as router
from app.services import limits, mail
from app.services.storage import LocalMediaStorage, get_media_storage


@pytest.fixture(autouse=True)
def media(client, tmp_path):
    app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(str(tmp_path))
    return tmp_path


def _signup(client, name):
    account = {
        "email": f"{name.lower()}@example.com",
        "password": "password123",
        "display_name": name,
    }
    token = client.post("/auth/signup", json=account).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _log_in(client, login):
    r = client.post("/auth/login", json=login)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _start(client):
    r = client.post("/demo")
    assert r.status_code == 201, r.text
    return _log_in(client, r.json())


def _get(client, me, path):
    r = client.get(path, headers=me)
    assert r.status_code == 200, r.text
    return r.json()


def _table(client, me):
    (table,) = _get(client, me, "/groups")
    return table


@contextmanager
def _db():
    with closing(app.dependency_overrides[get_db]()) as sessions:
        yield next(sessions)


def _rows() -> dict[str, int]:
    with _db() as db:
        return {
            t.name: db.scalar(select(func.count()).select_from(t))
            for t in Base.metadata.sorted_tables
        }


def _a_day_later():
    with _db() as db:
        db.execute(update(User).values(created_at=datetime.now(UTC) - timedelta(hours=25)))
        db.commit()


def test_a_visitor_gets_a_full_table(client):
    me = _start(client)
    assert _get(client, me, "/auth/me")["is_demo"] is True
    table = _table(client, me)
    assert len(table["players"]) == 6
    assert "יוסי" in [p["display_name"] for p in table["players"]]

    nights = _get(client, me, f"/groups/{table['id']}/sessions")
    closed = [n for n in nights if n["status"] == "closed"]
    assert len(closed) == 10
    assert [n["type"] for n in closed].count("tournament") == 1
    today = datetime.now(UTC).date()
    assert all(n["played_on"] < today.isoformat() for n in closed)
    assert all(n["played_on"] > (today - timedelta(days=366)).isoformat() for n in closed)

    (tonight,) = [n for n in nights if n["status"] == "open"]
    assert table["open_session_id"] == tonight["id"]
    (pizza,) = _get(client, me, f"/sessions/{tonight['id']}/expenses")
    assert pizza["description"] == "Pizza"

    (plan,) = _get(client, me, f"/groups/{table['id']}/game-nights")
    assert {p["answer"] for p in plan["players"]} == {"going", "maybe", "out", None}
    assert _get(client, me, f"/groups/{table['id']}/blind-structures")

    hands = _get(client, me, "/me/hands")
    assert {h["game_type"] for h in hands} == {"holdem", "omaha"}
    beats = [_get(client, me, f"/hands/{h['id']}")["bad_beat"] for h in hands]
    assert len([beat for beat in beats if beat]) == 1

    events = _get(client, me, f"/groups/{table['id']}/feed")
    assert len(events) == 13  # ten nights and three hands
    assert sum(event["comments"] for event in events) >= 3


def test_the_numbers_add_up(client):
    """The results are written by hand, so check them like the app checks a real night."""
    me = _start(client)
    table = _table(client, me)
    for night in _get(client, me, f"/groups/{table['id']}/sessions"):
        details = _get(client, me, f"/sessions/{night['id']}")
        if night["status"] == "closed":
            assert details["balance"] == 0, night
        assert all((p["cash_out"] or 0) >= 0 for p in details["players"])
    standings = _get(client, me, f"/groups/{table['id']}/leaderboard")["entries"]
    assert sum(entry["net_profit"] for entry in standings) == 0
    assert standings[0]["current_streak"] >= 3  # somebody is on a run

    # The visitor can finish the running night like any host.
    night = table["open_session_id"]
    players = _get(client, me, f"/sessions/{night}")["players"]
    left = sum(p["buy_in_total"] for p in players) - sum(p["cash_out"] or 0 for p in players)
    for player in players:
        if player["cash_out"] is None:
            cash_out = {"user_id": player["user_id"], "amount": left}
            client.put(f"/sessions/{night}/cashout", json=cash_out, headers=me)
            left = 0
    assert client.post(f"/sessions/{night}/close", headers=me).status_code == 200


def test_every_visitor_has_a_table_of_their_own(client):
    one, two = _start(client), _start(client)
    table = _table(client, one)
    assert table["id"] != _table(client, two)["id"]
    path = f"/groups/{table['id']}"
    assert client.get(path, headers=two).status_code == 404
    client.patch(path, json={"name": "Spoiled"}, headers=one)
    assert _table(client, two)["name"] == "The Kitchen Table"


def test_a_demo_stays_out_of_real_tables(client):
    dana = _signup(client, "Dana")
    assert _get(client, dana, "/auth/me")["is_demo"] is False
    code = client.post("/groups", json={"name": "Real"}, headers=dana).json()["invite_code"]
    me = _start(client)
    answers = [
        client.post("/groups/join", json={"invite_code": c}, headers=me) for c in (code, "NOSUCH")
    ]
    # The same answer for both, so it doesn't tell which codes exist.
    assert [r.status_code for r in answers] == [403, 403]
    assert answers[0].json() == answers[1].json()
    assert "Sign up" in answers[0].json()["detail"]


def test_demos_are_gone_after_a_day_and_nothing_else_is(client, media):
    dana = _signup(client, "Dana")
    client.post("/groups", json={"name": "Real"}, headers=dana)
    before = _rows()

    old = _start(client)
    table = _table(client, old)
    # What the visitor adds goes too, also when a real person came to look.
    guest = {"display_name": "Uncle Bob"}
    client.post(f"/groups/{table['id']}/members/guest", json=guest, headers=old)
    client.post("/groups", json={"name": "Second"}, headers=old)
    client.post("/me/entries", json={"played_on": "2026-01-02", "net": 500}, headers=old)
    code = _get(client, old, f"/groups/{table['id']}")["invite_code"]
    client.post("/groups/join", json={"invite_code": code}, headers=dana)
    with _db() as db:
        user = db.scalar(select(User).where(User.is_demo, User.password_hash != "!"))
        soon = datetime.now(UTC) + timedelta(hours=1)
        db.add(PasswordReset(user_id=user.id, token_hash="x", expires_at=soon))
        db.commit()
    hand = _get(client, old, "/me/hands")[0]["id"]
    client.get(f"/hands/{hand}/card-image", headers=old)
    assert list(media.rglob(f"{hand}*"))

    _start(client)  # too early to delete anything
    assert client.get("/auth/me", headers=old).status_code == 200

    _a_day_later()
    fresh = _start(client)
    assert client.get("/auth/me", headers=old).status_code == 401
    assert not list(media.rglob(f"{hand}*"))
    assert [t["name"] for t in _get(client, dana, "/groups")] == ["Real"]
    assert len(_table(client, fresh)["players"]) == 6

    # Without the one that just started, everything is as it was before the demos.
    one_demo = {name: count - before[name] for name, count in _rows().items()}
    assert one_demo["users"] == 6
    assert one_demo["groups"] == 1
    assert one_demo["sessions"] == 11
    assert one_demo["personal_entries"] == 0
    assert one_demo["password_resets"] == 0


def test_no_email_goes_to_a_made_up_address(client, monkeypatch):
    sent = []
    monkeypatch.setattr(mail, "send", lambda to, *_: sent.append(to))
    _signup(client, "Dana")
    demo = client.post("/demo").json()["email"]
    for email in (demo, "dana@example.com"):
        # The same answer for both, like for an address without an account.
        r = client.post("/auth/password-reset", json={"email": email})
        assert r.status_code == 202, r.text
    assert sent == ["dana@example.com"]
    assert _rows()["password_resets"] == 1


def test_a_failed_cleanup_doesnt_stop_the_next_visitor(client, monkeypatch, caplog):
    def broken(_):
        raise OperationalError("DELETE", {}, Exception("deadlock detected"))

    monkeypatch.setattr(router, "delete_old_demos", broken)
    assert _table(client, _start(client))
    assert "Couldn't delete old demos" in caplog.text


def test_demos_are_limited_by_address(client, monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(limits, "demos", limits.Limit(2, minutes=60))
    monkeypatch.setattr(limits.time, "time", lambda: 1_800_000_000.0)
    visitor = TestClient(app, client=("8.8.8.8", 50000))
    assert [visitor.post("/demo").status_code for _ in range(3)] == [201, 201, 429]
    someone_else = TestClient(app, client=("8.8.4.4", 50000))
    assert someone_else.post("/demo").status_code == 201


def test_the_command_fills_a_local_database(client, monkeypatch, capsys):
    monkeypatch.setattr(command, "SessionLocal", _db)
    monkeypatch.setattr(command, "getpass", lambda _: "my-own-choice")
    command.main()
    printed = capsys.readouterr().out
    assert "my-own-choice" not in printed
    email = next(word for word in printed.split() if "@" in word)
    assert _table(client, _log_in(client, {"email": email, "password": "my-own-choice"}))


def test_the_command_needs_a_password(client, monkeypatch):
    monkeypatch.setattr(command, "SessionLocal", _db)
    monkeypatch.setattr(command, "getpass", lambda _: "")
    with pytest.raises(SystemExit):
        command.main()
    assert _rows()["users"] == 0
