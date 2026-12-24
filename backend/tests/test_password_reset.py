"""Forgot your password? A link by email, once, for an hour, and nobody learns who plays."""
import re
import smtplib
from contextlib import closing
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update

from app import security
from app.config import Settings, settings
from app.database import get_db
from app.main import app
from app.models.password_reset import PasswordReset
from app.models.user import User
from app.services import limits, mail

OLD, NEW = "correct-horse-battery", "new-horse-battery"
DEAD_LINK = "used already"


@pytest.fixture()
def inbox(monkeypatch):
    """Every email as (to, text), instead of sending it."""
    sent = []
    monkeypatch.setattr(mail, "send", lambda to, subject, text: sent.append((to, text)))
    return sent


@pytest.fixture()
def db(client):
    with closing(app.dependency_overrides[get_db]()) as sessions:
        yield next(sessions)


@pytest.fixture()
def production(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(limits.time, "time", lambda: 1_800_000_000.0)
    for limit in (
        limits.failed_logins,
        limits.signups,
        limits.reset_emails,
        limits.reset_visitors,
    ):
        monkeypatch.setattr(limit, "_window", -1)  # start counting from zero


def _signup(client, email="idan@example.com"):
    body = {"email": email, "password": OLD, "display_name": "Idan"}
    r = client.post("/auth/signup", json=body)
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _login(client, password, email="idan@example.com"):
    return client.post("/auth/login", json={"email": email, "password": password})


def _ask(client, email="idan@example.com"):
    return client.post("/auth/password-reset", json={"email": email})


def _token(inbox):
    return re.search(r"http://localhost:3000/reset-password#(\w+)\n", inbox[-1][1])[1]


def _choose(client, token, password=NEW):
    body = {"token": token, "password": password}
    return client.post("/auth/password-reset/confirm", json=body)


def test_a_new_password_replaces_the_old_one(client, inbox):
    _signup(client)
    assert _ask(client, "Idan@Example.com").status_code == 202
    ((to, _),) = inbox
    assert to == "idan@example.com"
    assert _choose(client, _token(inbox)).status_code == 204
    assert _login(client, OLD).status_code == 401
    assert _login(client, NEW).status_code == 200


def test_the_database_never_sees_the_token(client, inbox, db):
    _signup(client)
    _ask(client)
    row = db.scalars(select(PasswordReset)).one()
    assert row.token_hash == security.hash_reset_token(_token(inbox))
    assert _token(inbox) not in repr(vars(row))


def test_a_link_works_once(client, inbox):
    _signup(client)
    _ask(client)
    token = _token(inbox)
    assert _choose(client, token).status_code == 204
    again = _choose(client, token, "third-horse-battery")
    assert again.status_code == 400
    assert DEAD_LINK in again.json()["detail"]
    assert _login(client, NEW).status_code == 200


def test_a_new_password_ends_the_other_links(client, inbox):
    _signup(client)
    _signup(client, "dana@example.com")
    _ask(client, "dana@example.com")
    danas = _token(inbox)
    _ask(client)
    first = _token(inbox)
    _ask(client)
    # Emails can overtake each other, so the first link works until one is used.
    second = _token(inbox)
    assert _choose(client, first).status_code == 204
    assert DEAD_LINK in _choose(client, second).json()["detail"]
    assert _choose(client, danas).status_code == 204


def test_a_link_works_for_an_hour(client, inbox, db):
    _signup(client)
    for age, status in ((timedelta(minutes=59), 204), (timedelta(minutes=61), 400)):
        _ask(client)
        token = _token(inbox)
        db.execute(
            update(PasswordReset)
            .where(PasswordReset.token_hash == security.hash_reset_token(token))
            .values(expires_at=datetime.now(UTC) + timedelta(hours=1) - age)
        )
        db.commit()
        r = _choose(client, token)
        assert r.status_code == status
    assert "too old" in r.json()["detail"]


def test_old_links_are_cleaned_up(client, inbox, db):
    _signup(client)
    _ask(client)
    db.execute(update(PasswordReset).values(expires_at=datetime.now(UTC) - timedelta(days=2)))
    db.commit()
    _ask(client, "nobody@example.com")
    assert db.scalars(select(PasswordReset)).all() == []


def test_a_made_up_link_is_refused(client, inbox):
    _signup(client)
    _ask(client)
    r = _choose(client, "0" * 64)
    assert r.status_code == 400
    assert "isn't right" in r.json()["detail"]
    # The hash from a stolen database is no token either.
    assert _choose(client, security.hash_reset_token(_token(inbox))).status_code == 400
    assert _login(client, OLD).status_code == 200


def test_a_password_that_is_too_short_does_not_use_up_the_link(client, inbox):
    _signup(client)
    _ask(client)
    assert _choose(client, _token(inbox), "short").status_code == 422
    assert _choose(client, _token(inbox)).status_code == 204


def test_nobody_learns_who_has_an_account(client, inbox):
    _signup(client)
    known, unknown = _ask(client), _ask(client, "nobody@example.com")
    assert (known.status_code, known.content) == (unknown.status_code, unknown.content)
    assert [to for to, _ in inbox] == ["idan@example.com"]


def test_guests_and_deleted_accounts_get_nothing(client, inbox, db):
    host = _signup(client)
    table = client.post("/groups", json={"name": "Thursday"}, headers=host).json()
    guest = {"display_name": "Tal"}
    client.post(f"/groups/{table['id']}/members/guest", json=guest, headers=host)
    # Real guests have addresses that nobody can ask for. Even with another one:
    db.execute(update(User).where(User.is_guest).values(email="tal@example.com"))
    db.commit()
    _ask(client, "tal@example.com")
    assert inbox == []

    _ask(client)
    token = _token(inbox)
    r = client.post("/me/deletion", json={"password": OLD}, headers=host)
    assert r.status_code == 204
    assert db.scalars(select(PasswordReset)).all() == []
    assert _choose(client, token).status_code == 400
    _ask(client)
    assert len(inbox) == 1


def test_a_new_password_ends_every_session(client, inbox):
    old = _signup(client)
    dana = _signup(client, "dana@example.com")
    _ask(client)
    assert client.get("/auth/me", headers=old).status_code == 200
    _choose(client, _token(inbox))
    odds = "/odds?hand=AS,KD&hand=QH,QC"
    for path in ("/auth/me", "/groups", odds):
        assert client.get(path, headers=old).status_code == 401, path
        assert client.get(path, headers=dana).status_code == 200, path
    new = {"Authorization": f"Bearer {_login(client, NEW).json()['access_token']}"}
    assert client.get("/auth/me", headers=new).status_code == 200


def test_logins_from_before_this_feature_stay(client):
    me = _signup(client)
    payload = security.jwt.decode(
        me["Authorization"].removeprefix("Bearer "), settings.api_jwt_secret, algorithms=["HS256"]
    )
    del payload["pwv"]
    token = security.jwt.encode(payload, settings.api_jwt_secret, algorithm="HS256")
    r = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200


# --- limits ---


def test_an_inbox_can_not_be_flooded(client, production, inbox):
    _signup(client)
    for email in ("idan@example.com", "nobody@example.com"):  # no difference between them
        assert [_ask(client, email).status_code for _ in range(6)] == [202] * 5 + [429]
    assert _ask(client, "IDAN@example.com").status_code == 429
    assert len(inbox) == 5


def test_one_visitor_can_not_try_every_address(client, production, inbox):
    visitor = TestClient(app, client=("8.8.8.8", 50000))
    codes = [_ask(visitor, f"p{i}@example.com").status_code for i in range(21)]
    assert codes == [202] * 20 + [429]
    someone_else = TestClient(app, client=("8.8.4.4", 50000))
    assert _ask(someone_else, "p21@example.com").status_code == 202


def test_after_guessing_too_often_the_new_password_works_at_once(client, production, inbox):
    _signup(client)
    for _ in range(10):
        _login(client, "wrong")
    assert _login(client, OLD).status_code == 429
    _ask(client)
    _choose(client, _token(inbox))
    assert _login(client, NEW).status_code == 200


# --- the mail server ---


class FakeServer:
    """Stands in for smtplib.SMTP and writes down what happens."""

    def __init__(self, *, starttls=True, refuses=None):
        self.starttls_offered, self.refuses = starttls, refuses
        self.did, self.messages = [], []

    def __call__(self, host, port, **_):
        self.did.append(f"{host}:{port}")
        return self

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        self.did.append("close")

    def ehlo(self):
        pass

    def has_extn(self, name):
        return name == "starttls" and self.starttls_offered

    def starttls(self, context):
        assert context.check_hostname
        self.did.append("starttls")

    def login(self, user, password):
        self.did.append(f"login {user} {password}")

    def send_message(self, message):
        if self.refuses:
            raise self.refuses
        self.messages.append(message)


@pytest.fixture()
def smtp(monkeypatch):
    def configure(server, port=587, user="resend"):
        monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
        monkeypatch.setattr(settings, "smtp_port", port)
        monkeypatch.setattr(settings, "smtp_user", user)
        monkeypatch.setattr(settings, "smtp_password", "key")
        monkeypatch.setattr(settings, "mail_from", "noreply@example.com")
        monkeypatch.setattr(smtplib, "SMTP_SSL" if port in mail.TLS_PORTS else "SMTP", server)
        return server

    return configure


@pytest.mark.parametrize(("port", "steps"), [(587, ["starttls"]), (465, []), (2465, [])])
def test_emails_go_through_the_mail_server_encrypted(smtp, port, steps):
    server = smtp(FakeServer(), port)
    mail.send("idan@example.com", "Hello", "Hi Idan")
    assert server.did == [f"smtp.example.com:{port}", *steps, "login resend key", "close"]
    (message,) = server.messages
    assert message["From"] == "PokerNight <noreply@example.com>"
    assert (message["To"], message["Subject"]) == ("idan@example.com", "Hello")
    assert message.get_content() == "Hi Idan\n"


def test_a_password_never_travels_unencrypted(smtp):
    server = smtp(FakeServer(starttls=False))
    with pytest.raises(mail.MailError):
        mail.send("idan@example.com", "Hello", "Hi")
    assert server.did == ["smtp.example.com:587", "close"]
    # A mail server on the same machine often has neither passwords nor encryption.
    server = smtp(FakeServer(starttls=False), port=25, user="")
    mail.send("idan@example.com", "Hello", "Hi")
    assert len(server.messages) == 1


def test_a_broken_mail_server_is_in_the_log_without_the_address(client, smtp, caplog):
    _signup(client)
    refused = smtplib.SMTPRecipientsRefused({"idan@example.com": (550, b"idan@example.com?")})
    smtp(FakeServer(refuses=refused))
    assert _ask(client).status_code == 202  # the answer still tells nothing
    (record,) = [r for r in caplog.records if r.levelname == "ERROR"]
    assert "550" in record.getMessage()
    assert "idan@" not in record.getMessage()


def test_in_dev_the_email_is_in_the_log(client, caplog):
    _signup(client)
    with caplog.at_level("INFO"):
        _ask(client)
    assert re.search(r"To: idan@example.com.*/reset-password#\w{64}\n", caplog.text, re.DOTALL)


def test_without_a_mail_server_production_does_not_offer_it(client, monkeypatch, inbox):
    assert client.get("/auth/password-reset").json() == {"available": True}
    _signup(client)
    monkeypatch.setattr(settings, "environment", "production")
    assert client.get("/auth/password-reset").json() == {"available": False}
    assert _ask(client).status_code == 503
    assert inbox == []


@pytest.mark.parametrize(
    "wrong",
    [
        {"smtp_host": "smtp.example.com"},
        {"mail_from": "noreply@example.com"},
        {"smtp_host": "smtp.example.com", "mail_from": "PokerNight <noreply@example.com>"},
        {"smtp_host": "smtp.example.com", "mail_from": "a@example.com", "cors_origins": ""},
    ],
)
def test_half_a_mail_server_stops_the_api_from_starting(wrong):
    with pytest.raises(ValueError, match="SMTP_HOST|MAIL_FROM|CORS_ORIGINS"):
        Settings(_env_file=None, **wrong)
