"""Auth flow: signup, duplicate guard, login, and the JWT-protected /auth/me."""
import datetime as dt
import uuid

from app import security


def signup(client, email="alice@example.com", password="password123", name="Alice"):
    return client.post(
        "/auth/signup",
        json={"email": email, "password": password, "display_name": name},
    )


def test_signup_returns_token_and_user(client):
    r = signup(client)
    assert r.status_code == 201
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["email"] == "alice@example.com"
    assert body["user"]["display_name"] == "Alice"


def test_duplicate_email_is_rejected(client):
    signup(client)
    r = signup(client, name="Alice Again")
    assert r.status_code == 409


def test_login_succeeds_with_correct_password(client):
    signup(client)
    r = client.post(
        "/auth/login", json={"email": "alice@example.com", "password": "password123"}
    )
    assert r.status_code == 200
    assert r.json()["access_token"]


def test_login_fails_with_wrong_password(client):
    signup(client)
    r = client.post(
        "/auth/login", json={"email": "alice@example.com", "password": "nope"}
    )
    assert r.status_code == 401


def test_me_requires_a_token(client):
    assert client.get("/auth/me").status_code == 401


def test_me_returns_the_current_user(client):
    token = signup(client).json()["access_token"]
    r = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["email"] == "alice@example.com"


def test_an_expired_token_is_refused(client, monkeypatch):
    user = signup(client).json()["user"]
    monkeypatch.setattr(security, "TOKEN_TTL", dt.timedelta(seconds=-1))
    token = security.create_access_token(uuid.UUID(user["id"]), 0)
    r = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401
