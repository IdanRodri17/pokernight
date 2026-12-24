"""Pytest fixtures: an isolated in-memory SQLite DB per test, no Postgres needed."""
import bcrypt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (register all models on Base.metadata)
from app.database import Base, get_db
from app.main import app

_real_gensalt = bcrypt.gensalt


@pytest.fixture(autouse=True)
def _cheap_password_hashing(monkeypatch):
    """bcrypt is slow on purpose. Tests sign up hundreds of users, so use the
    minimum cost here; production keeps bcrypt's default."""
    monkeypatch.setattr(bcrypt, "gensalt", lambda *_, **__: _real_gensalt(rounds=4))


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    # Postgres always checks foreign keys, SQLite only when asked.
    event.listen(engine, "connect", lambda db, _: db.execute("PRAGMA foreign_keys = ON"))
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
