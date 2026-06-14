"""Application configuration, loaded from environment variables.

All settings come from the environment (or a local .env file). In Docker the
values are injected by docker-compose; for local dev, copy .env.example to .env.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    # Postgres connection as a SQLAlchemy URL (psycopg 3 driver).
    database_url: str = (
        "postgresql+psycopg://pokernight:pokernight@localhost:5432/pokernight"
    )

    # Secret used to sign/verify the API JWT (HS256). Override in every real env.
    api_jwt_secret: str = "dev-only-change-me"

    # Comma-separated list of allowed CORS origins. Never "*".
    cors_origins: str = "http://localhost:3000"

    # Base URL of the PokerVision detection service (called by /public/winner).
    pokervision_url: str = "https://rodri17-pokervision-backend.hf.space"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
