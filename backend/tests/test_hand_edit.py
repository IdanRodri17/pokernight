"""Editing a logged hand (PATCH /hands/{id}).

Only the logger may edit; it fully replaces the editable fields + player set and
invalidates the cached card image. Other users get 404 (existence not leaked).
"""
from app.main import app
from app.services.storage import LocalMediaStorage, get_media_storage

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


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


def test_logger_can_edit_hand(client):
    tok = _signup(client, "he1@x.com")
    gid = _group(client, tok)
    hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()["id"]
    r = client.patch(
        f"/hands/{hid}",
        json={**HAND, "pot": 99900, "winning_hand": "Flush", "notes": "fixed the river"},
        headers=_auth(tok),
    )
    assert r.status_code == 200, r.text
    got = client.get(f"/hands/{hid}", headers=_auth(tok)).json()
    assert got["pot"] == 99900
    assert got["winning_hand"] == "Flush"
    assert got["notes"] == "fixed the river"


def test_edit_replaces_the_player_set(client):
    tok = _signup(client, "he2@x.com")
    gid = _group(client, tok)
    hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()["id"]
    three = {
        **HAND,
        "players": [
            {"name": "A", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Trips"},
            {"name": "B", "hole_cards": ["9D", "9C"], "won": False},
            {"name": "C", "hole_cards": ["2D", "2C"], "won": False},
        ],
    }
    assert client.patch(f"/hands/{hid}", json=three, headers=_auth(tok)).status_code == 200
    got = client.get(f"/hands/{hid}", headers=_auth(tok)).json()
    assert [p["name"] for p in got["players"]] == ["A", "B", "C"]


def test_only_the_logger_can_edit(client):
    host = _signup(client, "he3h@x.com", "Host")
    gid = _group(client, host)
    code = client.get(f"/groups/{gid}", headers=_auth(host)).json()["invite_code"]
    hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(host)).json()["id"]
    member = _signup(client, "he3m@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": code}, headers=_auth(member))
    # a member who didn't log it can't edit it (404, not 403)
    assert client.patch(f"/hands/{hid}", json=HAND, headers=_auth(member)).status_code == 404


def test_edit_validates_board_and_players(client):
    tok = _signup(client, "he4@x.com")
    gid = _group(client, tok)
    hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()["id"]
    assert client.patch(f"/hands/{hid}", json={**HAND, "board": ["AH", "KD"]}, headers=_auth(tok)).status_code == 422
    assert client.patch(f"/hands/{hid}", json={**HAND, "players": []}, headers=_auth(tok)).status_code == 422


def test_edit_personal_hand_location(client):
    tok = _signup(client, "he5@x.com")
    hid = client.post(
        "/me/hands", json={**HAND, "location": "Home"}, headers=_auth(tok)
    ).json()["id"]
    assert client.patch(
        f"/hands/{hid}", json={**HAND, "location": "The garage"}, headers=_auth(tok)
    ).status_code == 200
    assert client.get(f"/hands/{hid}", headers=_auth(tok)).json()["location"] == "The garage"


def test_an_edited_hand_gets_a_new_picture_on_every_replica(client, tmp_path):
    def use_replica(name):
        """Each copy of the API keeps the pictures it drew on its own disk."""
        app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(
            str(tmp_path / name)
        )

    def picture():
        r = client.get(f"/hands/{hid}/card-image", headers=_auth(tok))
        assert r.status_code == 200 and r.content[:8] == PNG_MAGIC
        return r.content

    try:
        tok = _signup(client, "he6@x.com")
        gid = _group(client, tok)
        hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()["id"]
        use_replica("a")
        old = picture()
        assert picture() == old
        assert len(list(tmp_path.glob("a/hands/*"))) == 1

        use_replica("b")
        edited = client.patch(f"/hands/{hid}", json={**HAND, "pot": 100}, headers=_auth(tok))
        assert edited.status_code == 200
        assert picture() != old
        use_replica("a")
        assert picture() != old
    finally:
        app.dependency_overrides.pop(get_media_storage, None)


def test_a_picture_that_cannot_be_kept_is_still_shown(client, tmp_path):
    (tmp_path / "hands").write_text("a file where the folder should be")
    app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(str(tmp_path))
    try:
        tok = _signup(client, "he8@x.com")
        gid = _group(client, tok)
        hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()["id"]
        r = client.get(f"/hands/{hid}/card-image", headers=_auth(tok))
        assert r.status_code == 200 and r.content[:8] == PNG_MAGIC
    finally:
        app.dependency_overrides.pop(get_media_storage, None)


def test_edit_requires_auth(client):
    tok = _signup(client, "he7@x.com")
    gid = _group(client, tok)
    hid = client.post(f"/groups/{gid}/hands", json=HAND, headers=_auth(tok)).json()["id"]
    assert client.patch(f"/hands/{hid}", json=HAND).status_code == 401
