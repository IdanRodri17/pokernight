"""What only matters on a real server: limits, logs, metrics, health checks, gateway."""
import json
import logging

import pytest
from fastapi.testclient import TestClient
from prometheus_client import REGISTRY
from sqlalchemy.exc import OperationalError

from app.config import settings
from app.database import get_db
from app.main import app
from app.observability import JsonFormatter
from app.services import detection, limits


@pytest.fixture()
def production(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    for limit in (limits.failed_logins, limits.signups, limits.photos):
        monkeypatch.setattr(limit, "_window", -1)  # start counting from zero


@pytest.fixture()
def clock(monkeypatch):
    now = {"time": 1_800_000_000.0}  # the start of a quarter of an hour
    monkeypatch.setattr(limits.time, "time", lambda: now["time"])
    return now


def _signup(client, email):
    body = {"email": email, "password": "password123", "display_name": "Idan"}
    return client.post("/auth/signup", json=body)


def _login(client, email, password):
    return client.post("/auth/login", json={"email": email, "password": password})


# --- limits ---


def test_guessing_a_password_is_stopped(client, production, clock):
    _signup(client, "idan@example.com")
    _signup(client, "dana@example.com")
    for _ in range(10):
        assert _login(client, "Idan@example.com", "wrong").status_code == 401

    clock["time"] += 60
    refused = _login(client, "idan@example.com", "password123")
    assert refused.status_code == 429
    assert refused.headers["retry-after"] == "840"
    assert refused.json()["detail"] == "Too many attempts. Try again in 14 min."
    assert _login(client, "dana@example.com", "password123").status_code == 200

    clock["time"] += 840
    assert _login(client, "idan@example.com", "password123").status_code == 200


def test_guessing_the_password_to_delete_an_account_is_stopped(client, production, clock):
    token = _signup(client, "idan@example.com").json()["access_token"]
    me = {"Authorization": f"Bearer {token}"}

    def delete(password):
        return client.post("/me/deletion", json={"password": password}, headers=me).status_code

    assert [delete("wrong") for _ in range(10)] == [403] * 10
    assert delete("password123") == 429
    # Neither place gives extra tries for the other.
    assert _login(client, "idan@example.com", "password123").status_code == 429
    clock["time"] += 15 * 60
    assert delete("password123") == 204


def test_mass_signups_are_stopped(client, production, clock):
    attacker = TestClient(app, client=("2a00:1450:4001::1", 50000))
    for i in range(29):
        assert _signup(attacker, f"p{i}@example.com").status_code == 201
        assert _signup(attacker, f"p{i}@example.com").status_code == 409  # doesn't use a turn
    assert _signup(attacker, "p29@example.com").status_code == 201
    assert _signup(attacker, "p30@example.com").status_code == 429

    same_network = TestClient(app, client=("2a00:1450:4001::beef", 50000))
    assert _signup(same_network, "p30@example.com").status_code == 429
    someone_else = TestClient(app, client=("8.8.4.4", 50000))
    assert _signup(someone_else, "p30@example.com").status_code == 201


def test_photo_reading_is_limited(client, production, clock, monkeypatch):
    monkeypatch.setattr(detection, "detect_upload", lambda _: {})
    photo = {"file": ("table.jpg", b"jpeg", "image/jpeg")}
    visitor = TestClient(app, client=("8.8.8.8", 50000))
    codes = [visitor.post("/public/winner", files=photo).status_code for _ in range(31)]
    assert codes == [200] * 30 + [429]


def test_visitors_hidden_behind_a_gateway_are_not_one_person(client, production, clock, caplog):
    limits._warn_once.cache_clear()
    behind = TestClient(app, client=("10.42.0.1", 50000))
    for i in range(31):
        assert _signup(behind, f"p{i}@example.com").status_code == 201
    warnings = [r for r in caplog.records if "Can't see visitors" in r.getMessage()]
    assert len(warnings) == 1


def test_no_limits_in_dev(client, clock):
    for _ in range(11):
        assert _login(client, "idan@example.com", "wrong").status_code == 401


# --- logs and metrics ---


def test_every_answer_carries_a_request_id(client):
    assert len(client.get("/").headers["x-request-id"]) == 32
    given = client.get("/", headers={"X-Request-ID": "gateway-1234"})
    assert given.headers["x-request-id"] == "gateway-1234"
    forged = client.get("/", headers={"X-Request-ID": 'x" evil: 1'})
    assert len(forged.headers["x-request-id"]) == 32


def test_requests_are_logged_by_route_without_ids(client, caplog):
    before = REGISTRY.get_sample_value(
        "http_requests_total", {"method": "GET", "route": "/groups/{group_id}", "status": "401"}
    )
    with caplog.at_level(logging.INFO, logger="app.requests"):
        client.get("/groups/8f14e45f-0000-0000-0000-000000000000")
        client.get("/livez")
    (record,) = caplog.records
    entry = json.loads(JsonFormatter().format(record))
    assert entry["message"] == "GET /groups/{group_id} 401"
    assert (entry["status"], entry["level"]) == (401, "INFO")
    assert entry["duration_ms"] >= 0
    after = REGISTRY.get_sample_value(
        "http_requests_total", {"method": "GET", "route": "/groups/{group_id}", "status": "401"}
    )
    assert after == (before or 0) + 1


def test_a_crash_is_logged_and_still_answered(client, caplog, monkeypatch):
    def crash(_):
        raise RuntimeError("boom")

    monkeypatch.setattr(detection, "detect_upload", crash)
    site = settings.cors_origins_list[0]
    r = client.post(
        "/public/winner",
        files={"file": ("table.jpg", b"jpeg", "image/jpeg")},
        headers={"Origin": site},
    )
    assert r.status_code == 500
    assert r.json() == {"detail": "Something went wrong on our side."}
    # Without this header the browser would call it a network failure.
    assert r.headers["access-control-allow-origin"] == site
    crash_log = next(rec for rec in caplog.records if rec.exc_info)
    assert "boom" in json.loads(JsonFormatter().format(crash_log))["exception"]


# --- health and gateway ---


def test_alive_without_a_database_but_not_ready(client):
    def broken():
        class Session:
            def execute(self, _):
                raise OperationalError("SELECT 1", {}, Exception("connection refused"))

        yield Session()

    assert client.get("/readyz").status_code == 200
    app.dependency_overrides[get_db] = broken
    assert client.get("/livez").status_code == 200
    assert client.get("/readyz").status_code == 503
    assert client.get("/health").json() == {"status": "degraded", "database": "disconnected"}


def test_works_behind_a_path_prefix(monkeypatch):
    monkeypatch.setattr(app, "root_path", "/backend")
    with TestClient(app) as client:
        for path in ("/backend/livez", "/livez", "/backend/openapi.json"):
            assert client.get(path).status_code == 200, path
        assert client.get("/backendlivez").status_code == 404
