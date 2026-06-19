"""Personal media folder (Phase 3, Step 15).

A user can log hands straight to their own folder (no group), and group hands
they tick "also save to my folder" show up there too. The folder is private:
another user can never see or fetch them (404, not 403).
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


PERSONAL = {
    "board": ["2H", "7S", "AH", "KD", "5C"],
    "players": [
        {"name": "Me", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Two Pair"},
        {"name": "Villain", "hole_cards": ["9D", "9C"], "won": False},
    ],
    "pot": 5000,
    "winning_hand": "Two Pair",
    "location": "Home game",
}

GROUP_HAND = {
    "board": ["2H", "7S", "AH", "KD", "5C"],
    "players": [
        {"name": "Me", "hole_cards": ["AS", "KS"], "won": True, "hand_description": "Two Pair"},
        {"name": "Villain", "hole_cards": ["9D", "9C"], "won": False},
    ],
    "pot": 5000,
    "winning_hand": "Two Pair",
}


def test_create_and_list_personal_hand(client):
    tok = _signup(client, "ph1@x.com")
    r = client.post("/me/hands", json=PERSONAL, headers=_auth(tok))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["group_id"] is None
    assert body["location"] == "Home game"
    assert body["currency"] == "ILS"

    rows = client.get("/me/hands", headers=_auth(tok)).json()
    assert len(rows) == 1
    assert rows[0]["location"] == "Home game"
    assert rows[0]["winner_name"] == "Me"
    assert rows[0]["player_count"] == 2
    assert rows[0]["currency"] == "ILS"  # personal hands have no group currency


def test_personal_folder_is_private(client):
    a = _signup(client, "ph2a@x.com")
    b = _signup(client, "ph2b@x.com")
    hid = client.post("/me/hands", json=PERSONAL, headers=_auth(a)).json()["id"]
    assert client.get("/me/hands", headers=_auth(b)).json() == []
    assert client.get(f"/hands/{hid}", headers=_auth(b)).status_code == 404
    assert client.get(f"/hands/{hid}", headers=_auth(a)).status_code == 200


def test_group_hand_saved_to_personal_appears_in_folder(client):
    tok = _signup(client, "ph3@x.com")
    gid = _group(client, tok)
    # without the flag -> stays out of the personal folder
    client.post(f"/groups/{gid}/hands", json=GROUP_HAND, headers=_auth(tok))
    assert client.get("/me/hands", headers=_auth(tok)).json() == []
    # with the flag -> shows up in the folder
    client.post(
        f"/groups/{gid}/hands", json={**GROUP_HAND, "save_to_personal": True}, headers=_auth(tok)
    )
    rows = client.get("/me/hands", headers=_auth(tok)).json()
    assert len(rows) == 1


def test_personal_hand_card_image(client, tmp_path):
    app.dependency_overrides[get_media_storage] = lambda: LocalMediaStorage(str(tmp_path))
    try:
        a = _signup(client, "ph4a@x.com")
        hid = client.post("/me/hands", json=PERSONAL, headers=_auth(a)).json()["id"]
        r = client.get(f"/hands/{hid}/card-image", headers=_auth(a))
        assert r.status_code == 200, r.text
        assert r.headers["content-type"] == "image/png"
        assert r.content[:8] == PNG_MAGIC
        b = _signup(client, "ph4b@x.com")
        assert client.get(f"/hands/{hid}/card-image", headers=_auth(b)).status_code == 404
    finally:
        app.dependency_overrides.pop(get_media_storage, None)


def test_personal_folder_uses_group_currency_for_saved_group_hands(client):
    tok = _signup(client, "ph6@x.com")
    gid = client.post(
        "/groups", json={"name": "G", "currency": "USD"}, headers=_auth(tok)
    ).json()["id"]
    client.post(
        f"/groups/{gid}/hands", json={**GROUP_HAND, "save_to_personal": True}, headers=_auth(tok)
    )
    rows = client.get("/me/hands", headers=_auth(tok)).json()
    assert rows[0]["currency"] == "USD"


def test_owner_keeps_access_to_saved_hand_after_leaving_group(client):
    host = _signup(client, "ph7h@x.com", "Host")
    gid = _group(client, host)
    code = client.get(f"/groups/{gid}", headers=_auth(host)).json()["invite_code"]
    member = _signup(client, "ph7m@x.com", "Mem")
    client.post("/groups/join", json={"invite_code": code}, headers=_auth(member))
    hid = client.post(
        f"/groups/{gid}/hands", json={**GROUP_HAND, "save_to_personal": True}, headers=_auth(member)
    ).json()["id"]
    members = client.get(f"/groups/{gid}", headers=_auth(host)).json()["members"]
    mem_id = next(m["user_id"] for m in members if m["display_name"] == "Mem")
    assert client.delete(f"/groups/{gid}/members/{mem_id}", headers=_auth(host)).status_code == 204
    # removed from the group, but the hand stays viewable in their personal folder
    assert client.get(f"/hands/{hid}", headers=_auth(member)).status_code == 200
    assert any(r["id"] == hid for r in client.get("/me/hands", headers=_auth(member)).json())


def test_personal_hand_validation(client):
    tok = _signup(client, "ph5@x.com")
    assert (
        client.post("/me/hands", json={**PERSONAL, "board": ["AH", "KD"]}, headers=_auth(tok)).status_code
        == 422
    )
    assert (
        client.post("/me/hands", json={**PERSONAL, "players": []}, headers=_auth(tok)).status_code == 422
    )


def test_personal_hands_require_auth(client):
    assert client.post("/me/hands", json=PERSONAL).status_code == 401
    assert client.get("/me/hands").status_code == 401
