"""Leaving PokerNight: taking your data along, and being forgotten."""
from contextlib import closing, contextmanager
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, update

from app.database import Base, get_db
from app.main import app
from app.models.group import GroupMember
from app.services.storage import LocalMediaStorage, get_media_storage

PASSWORD = "correct-horse-battery"


@pytest.fixture()
def media(tmp_path):
    app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(str(tmp_path))
    yield tmp_path
    app.dependency_overrides.pop(get_media_storage, None)


def _signup(client, name):
    r = client.post(
        "/auth/signup",
        json={
            "email": f"{name.lower()}@example.com",
            "password": PASSWORD,
            "display_name": name,
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["user"]["id"]


def _table(client, host, name="Thursday"):
    return client.post("/groups", json={"name": name}, headers=host).json()


def _join(client, table, member):
    r = client.post("/groups/join", json={"invite_code": table["invite_code"]}, headers=member)
    assert r.status_code == 200, r.text


def _guest(client, table, host, name):
    r = client.post(
        f"/groups/{table['id']}/members/guest", json={"display_name": name}, headers=host
    )
    return r.json()["user_id"]


def _night(client, table, host, results, *, close=True):
    """`results`: what everybody bought in for and cashed out with, by user id."""
    night = client.post(f"/groups/{table['id']}/sessions", json={}, headers=host).json()["id"]
    for user_id, (buy_in, cash_out) in results.items():
        client.post(
            f"/sessions/{night}/buyins",
            json={"amount": buy_in, "user_id": user_id},
            headers=host,
        )
        if cash_out is not None:
            client.put(
                f"/sessions/{night}/cashout",
                json={"amount": cash_out, "user_id": user_id},
                headers=host,
            )
    if close:
        r = client.post(f"/sessions/{night}/close?override=true", headers=host)
        assert r.status_code == 200, r.text
    return night


def _hand(client, path, me, players):
    r = client.post(
        path,
        json={
            "board": ["AS", "KS", "QS", "2D", "3C"],
            "players": players,
            "winning_hand": "Royal Flush",
            "pot": 5000,
        },
        headers=me,
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _delete(client, me, password=PASSWORD):
    return client.post("/me/deletion", json={"password": password}, headers=me)


@contextmanager
def _db():
    with closing(app.dependency_overrides[get_db]()) as sessions:
        yield next(sessions)


def _database() -> dict[str, list]:
    with _db() as db:
        return {t.name: db.execute(select(t)).all() for t in Base.metadata.sorted_tables}


def test_nothing_in_the_database_remembers_the_name(client, media):
    me, my_id = _signup(client, "Zebedee")
    dana, dana_id = _signup(client, "Dana")
    table = _table(client, me)
    _join(client, table, dana)
    # The money doesn't add up, so the night notes who closed it anyway.
    night = _night(client, table, me, {my_id: (10000, 18000), dana_id: (10000, 3000)})
    hand = _hand(
        client,
        f"/groups/{table['id']}/hands",
        me,
        [
            {"user_id": my_id, "name": "Zebedee", "hole_cards": ["JS", "10S"], "won": True},
            {"user_id": dana_id, "name": "Dana", "hole_cards": ["AD", "AC"], "won": False},
        ],
    )
    picture = client.get(f"/hands/{hand}/card-image", headers=dana).content
    client.post("/me/entries", json={"played_on": "2026-01-02", "net": 500}, headers=me)
    mine = _hand(
        client, "/me/hands", me, [{"name": "Zebedee", "hole_cards": ["JS", "10S"], "won": True}]
    )
    client.get(f"/hands/{mine}/card-image", headers=me)
    assert "Zebedee" in repr(_database())

    assert _delete(client, me).status_code == 204

    everything = repr(_database()).lower()
    assert "zebedee" not in everything
    assert "dana" in everything
    assert _database()["personal_entries"] == []
    # My own hand is gone with its picture; the shared one gets a new picture.
    assert not list(media.rglob(f"{mine}*"))
    assert client.get(f"/hands/{hand}/card-image", headers=dana).content != picture

    # For Dana the night still ended the same way.
    result = client.get(f"/sessions/{night}", headers=dana).json()
    assert {p["display_name"]: p["net"] for p in result["players"]} == {
        "Deleted player": 8000,
        "Dana": -7000,
    }
    (payment,) = client.get(f"/sessions/{night}/settlements", headers=dana).json()
    assert (payment["from_name"], payment["to_name"]) == ("Dana", "Deleted player")
    standings = client.get(f"/groups/{table['id']}/leaderboard", headers=dana).json()
    assert [e["display_name"] for e in standings["entries"]] == ["Deleted player", "Dana"]
    events = client.get(f"/groups/{table['id']}/feed", headers=dana).json()
    assert events
    assert all("Deleted player" in str(event["payload"]) for event in events)


def test_the_login_is_gone_and_the_email_is_free_again(client):
    me, _ = _signup(client, "Zebedee")
    _table(client, me)
    assert _delete(client, me).status_code == 204

    assert client.get("/auth/me", headers=me).status_code == 401
    login = {"email": "zebedee@example.com", "password": PASSWORD}
    assert client.post("/auth/login", json=login).status_code == 401

    again, _ = _signup(client, "Zebedee")
    assert client.get("/groups", headers=again).json() == []


def test_it_takes_the_password(client):
    me, _ = _signup(client, "Zebedee")
    r = _delete(client, me, "wrong-horse-battery")
    assert r.status_code == 403
    assert client.get("/auth/me", headers=me).json()["display_name"] == "Zebedee"
    assert client.post("/me/deletion", json={"password": PASSWORD}).status_code == 401


def test_the_table_goes_to_whoever_is_there_longest(client):
    me, _ = _signup(client, "Zebedee")
    dana, _ = _signup(client, "Dana")
    omer, _ = _signup(client, "Omer")
    noa, noa_id = _signup(client, "Noa")
    table = _table(client, me)
    _guest(client, table, me, "Tal")
    for friend in (noa, dana, omer):
        _join(client, table, friend)
    # Tal was there first but can't log in, and Noa has left already.
    client.delete(f"/groups/{table['id']}/members/{noa_id}", headers=me)
    with _db() as db:
        for day, name in enumerate(("Tal", "Noa", "Dana", "Omer"), start=1):
            joined = update(GroupMember).where(GroupMember.display_name == name)
            db.execute(joined.values(created_at=datetime(2026, 1, day)))
        db.commit()

    preview = client.get("/me/deletion", headers=me).json()
    assert preview == {"tables": [{"table": "Thursday", "new_host": "Dana"}]}
    assert client.get("/me/deletion", headers=dana).json() == {"tables": []}

    assert _delete(client, me).status_code == 204
    members = client.get(f"/groups/{table['id']}", headers=omer).json()["members"]
    assert {m["display_name"]: m["role"] for m in members} == {
        "Tal": "member",
        "Dana": "host",
        "Omer": "member",
    }


def test_a_member_who_leaves_changes_nothing_for_the_host(client):
    host, _ = _signup(client, "Dana")
    me, _ = _signup(client, "Zebedee")
    table = _table(client, host)
    _join(client, table, me)
    assert _delete(client, me).status_code == 204
    (left,) = client.get(f"/groups/{table['id']}", headers=host).json()["members"]
    assert (left["display_name"], left["role"]) == ("Dana", "host")


def test_a_table_nobody_can_open_any_more_is_deleted(client, media):
    me, my_id = _signup(client, "Zebedee")
    dana, dana_id = _signup(client, "Dana")
    theirs = _table(client, dana, "Office")
    their_night = _night(client, theirs, dana, {dana_id: (100, 100)})
    table = _table(client, me)
    tal = _guest(client, table, me, "Tal")
    _night(client, table, me, {my_id: (10000, 5000), tal: (10000, 15000)})
    hand = _hand(
        client,
        f"/groups/{table['id']}/hands",
        me,
        [{"user_id": tal, "name": "Tal", "hole_cards": ["JS", "10S"], "won": True}],
    )
    client.get(f"/hands/{hand}/card-image", headers=me)

    preview = client.get("/me/deletion", headers=me).json()
    assert preview == {"tables": [{"table": "Thursday", "new_host": None}]}
    assert _delete(client, me).status_code == 204

    r = client.post("/groups/join", json={"invite_code": table["invite_code"]}, headers=dana)
    assert r.status_code == 404
    assert not list(media.rglob(f"{hand}*"))
    # Only the other table and its night are left.
    left = _database()
    assert [row.name for row in left["groups"]] == ["Office"]
    assert [str(row.id) for row in left["sessions"]] == [their_night]
    assert {str(row.group_id) for row in left["feed_events"]} <= {theirs["id"]}
    for name in ("hands", "hand_players", "settlements"):
        assert left[name] == [], name
    assert len(left["group_members"]) == len(left["session_players"]) == 1


def test_an_open_night_can_still_be_finished(client):
    host, host_id = _signup(client, "Dana")
    me, my_id = _signup(client, "Zebedee")
    table = _table(client, host)
    _join(client, table, me)
    night = _night(client, table, host, {host_id: (100, 150), my_id: (100, None)}, close=False)
    assert _delete(client, me).status_code == 204

    body = {"amount": 50, "user_id": my_id}
    assert client.put(f"/sessions/{night}/cashout", json=body, headers=host).status_code == 200
    assert client.post(f"/sessions/{night}/close", headers=host).status_code == 200


def test_somebody_who_never_sat_down_still_cant_be_cashed_out(client):
    host, _ = _signup(client, "Dana")
    _, stranger = _signup(client, "Zebedee")
    night = _night(client, _table(client, host), host, {}, close=False)
    body = {"amount": 50, "user_id": stranger}
    assert client.put(f"/sessions/{night}/cashout", json=body, headers=host).status_code == 404


def test_the_export_has_everything_about_you(client, media):
    me, my_id = _signup(client, "Zebedee")
    dana, dana_id = _signup(client, "Dana")
    table = _table(client, dana)
    _join(client, table, me)
    _night(client, table, dana, {my_id: (10050, 18050), dana_id: (10000, 2000)})
    _night(client, table, dana, {dana_id: (700, 700)})  # not mine
    client.post(
        "/me/entries",
        json={"played_on": "2026-01-02", "net": -2550, "location": "Casino", "notes": "Tired"},
        headers=me,
    )
    _hand(client, "/me/hands", me, [{"name": "Me", "hole_cards": ["JS", "10S"], "won": True}])
    # Dana wrote down my cards, so they are about me too.
    _hand(
        client,
        f"/groups/{table['id']}/hands",
        dana,
        [{"user_id": my_id, "name": "Zebedee", "hole_cards": ["AD", "AC"], "won": True}],
    )

    r = client.get("/me/export", headers=me)
    assert r.status_code == 200
    assert "my-pokernight-data.json" in r.headers["content-disposition"]
    data = r.json()
    assert (data["you"]["name"], data["you"]["email"]) == ("Zebedee", "zebedee@example.com")
    assert [(t["table"], t["role"], t["still_there"]) for t in data["tables"]] == [
        ("Thursday", "member", True)
    ]
    (night,) = data["nights"]
    assert (night["buy_ins"], night["cash_out"], night["result"]) == (["100.50"], "180.50", "80.00")
    (payment,) = data["payments"]
    assert (payment["from"], payment["to"], payment["amount"]) == ("Dana", "Zebedee", "80.00")
    (game,) = data["your_own_games"]
    assert (game["location"], game["result"], game["notes"]) == ("Casino", "-25.50", "Tired")
    assert {hand["table"] for hand in data["hands"]} == {None, "Thursday"}
    assert client.get("/me/export").status_code == 401


def test_the_export_of_an_empty_account(client):
    me, _ = _signup(client, "Zebedee")
    data = client.get("/me/export", headers=me).json()
    assert [part for part, content in data.items() if content] == ["exported_at", "you"]


def _what_friends_do(client, table, me, my_id, dana, dana_id):
    """A planned game, a night with a tab, and some talk about it. Dana hosts."""
    in_two_days = (datetime.now(UTC) + timedelta(days=2)).isoformat()
    game = {"starts_at": in_two_days, "location": "Dana's place"}
    plan = client.post(f"/groups/{table['id']}/game-nights", json=game, headers=dana).json()
    client.put(f"/game-nights/{plan['id']}/answer", json={"answer": "going"}, headers=me)

    bought_in = {my_id: (100, None), dana_id: (100, None)}
    night = _night(client, table, dana, bought_in, close=False)
    for what, paid_by, split_between in (
        ("Pizza", my_id, None),
        ("Flowers", dana_id, [dana_id]),  # nothing to do with me
        ("Beer", dana_id, [my_id, dana_id]),
    ):
        cost = {
            "description": what,
            "amount": 6000,
            "paid_by": paid_by,
            "split_between": split_between,
        }
        r = client.post(f"/sessions/{night}/expenses", json=cost, headers=dana)
        assert r.status_code == 201, r.text
    for user_id in (my_id, dana_id):
        cash_out = {"amount": 100, "user_id": user_id}
        client.put(f"/sessions/{night}/cashout", json=cash_out, headers=dana)
    assert client.post(f"/sessions/{night}/close", headers=dana).status_code == 200

    (result,) = client.get(f"/groups/{table['id']}/feed", headers=me).json()
    client.post(f"/feed/{result['id']}/comments", json={"text": "Boring!"}, headers=me)
    client.post(f"/feed/{result['id']}/comments", json={"text": "Not for me"}, headers=dana)
    client.post(f"/feed/{result['id']}/reactions", json={"emoji": "🔥"}, headers=me)
    return night


def test_the_export_covers_every_feature(client):
    me, my_id = _signup(client, "Zebedee")
    dana, dana_id = _signup(client, "Dana")
    table = _table(client, dana)
    _join(client, table, me)
    _what_friends_do(client, table, me, my_id, dana, dana_id)
    omaha = {
        "game_type": "omaha",
        "board": ["AS", "KS", "QS", "2D", "3C"],
        "players": [{"name": "Me", "hole_cards": ["JS", "10S", "4D", "4C"], "won": True}],
    }
    assert client.post("/me/hands", json=omaha, headers=me).status_code == 201

    data = client.get("/me/export", headers=me).json()
    (game,) = data["planned_games"]
    assert (game["location"], game["your_answer"], game["planned_by_you"]) == (
        "Dana's place",
        "going",
        False,
    )
    beer, pizza = sorted(data["shared_costs"], key=lambda cost: cost["what"])
    assert (pizza["what"], pizza["paid_by"], pizza["amount"]) == ("Pizza", "Zebedee", "60.00")
    assert pizza["shared_by"] == "everybody who played"
    assert (beer["what"], beer["paid_by"]) == ("Beer", "Dana")
    assert beer["shared_by"] == ["Zebedee", "Dana"]
    assert [(c["table"], c["text"]) for c in data["comments"]] == [("Thursday", "Boring!")]
    assert [r["emoji"] for r in data["reactions"]] == ["🔥"]
    assert [hand["game"] for hand in data["hands"]] == ["omaha"]


def test_a_deleted_player_takes_answers_and_comments_along(client):
    me, my_id = _signup(client, "Zebedee")
    dana, dana_id = _signup(client, "Dana")
    table = _table(client, dana)
    _join(client, table, me)
    night = _what_friends_do(client, table, me, my_id, dana, dana_id)
    owed = client.get(f"/sessions/{night}/settlements", headers=dana).json()

    assert _delete(client, me).status_code == 204
    left = _database()
    assert left["reactions"] == []
    assert [str(answer.user_id) for answer in left["game_night_answers"]] == [dana_id]
    assert [comment.text for comment in left["comments"]] == ["Not for me"]
    # Who paid for the pizza still matters to Dana, who owes a part of it.
    costs = client.get(f"/sessions/{night}/expenses", headers=dana).json()
    assert {c["description"]: c["paid_by"]["display_name"] for c in costs} == {
        "Pizza": "Deleted player",
        "Beer": "Dana",
        "Flowers": "Dana",
    }
    still = client.get(f"/sessions/{night}/settlements", headers=dana).json()
    assert [p["amount"] for p in still] == [p["amount"] for p in owed]


def test_no_table_about_people_is_forgotten():
    """You added a table that refers to a user? Then it belongs in the export, and think
    about what happens to it when that person leaves. The privacy page promises both."""
    about_people = {
        table.name
        for table in Base.metadata.sorted_tables
        if any(key.column.table.name == "users" for key in table.foreign_keys)
    }
    # Not in the export: links for a new password. They are secrets, and only hashes at that.
    assert about_people - {"password_resets"} == {
        "buy_ins",
        "comments",
        "expenses",
        "game_night_answers",
        "game_nights",
        "group_members",
        "groups",
        "hand_players",
        "hands",
        "personal_entries",
        "reactions",
        "session_players",
        "sessions",
        "settlements",
    }
