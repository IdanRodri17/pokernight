"""Settings normalize managed-host DATABASE_URLs to the psycopg 3 dialect."""
from app.config import Settings


def test_normalizes_render_heroku_postgres_url():
    s = Settings(database_url="postgres://u:p@h:5432/db")
    assert s.database_url == "postgresql+psycopg://u:p@h:5432/db"


def test_normalizes_plain_postgresql_url():
    s = Settings(database_url="postgresql://u:p@h/db")
    assert s.database_url == "postgresql+psycopg://u:p@h/db"


def test_keeps_explicit_psycopg_url_unchanged():
    s = Settings(database_url="postgresql+psycopg://u:p@h/db")
    assert s.database_url == "postgresql+psycopg://u:p@h/db"
