"""Application configuration, loaded from environment variables.

All settings come from the environment (or a local .env file). In Docker the
values are injected by docker-compose; for local dev, copy .env.example to
backend/.env.
"""
from email.headerregistry import Address

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,  # or a wrong setting would print the secrets in the log
    )

    # "dev" relaxes the production guards below. Set ENVIRONMENT=production in deploys.
    environment: str = "dev"

    # Postgres connection as a SQLAlchemy URL (psycopg 3 driver).
    database_url: str = (
        "postgresql+psycopg://pokernight:pokernight@localhost:5432/pokernight"
    )

    # Secret used to sign/verify the API JWT (HS256). MUST be overridden in prod.
    api_jwt_secret: str = "dev-only-change-me-set-a-real-32char-secret"

    # Comma-separated list of allowed CORS origins. Never "*".
    cors_origins: str = "http://localhost:3000"

    # Where a gateway serves the API, e.g. "/backend" when it shares the web app's
    # domain. Requests work with and without it, so the gateway needn't strip it.
    root_path: str = ""

    # Serve Prometheus metrics on this port. Off unless set; never expose it publicly.
    metrics_port: int | None = None

    # Max accepted upload size for the public winner endpoint (bytes).
    max_upload_bytes: int = 10 * 1024 * 1024

    # Base URL of the PokerVision detection service (called by /public/winner).
    pokervision_url: str = "https://rodri17-pokervision-backend.hf.space"

    # Directory for stored media (hand-card images). Relative to the API's CWD;
    # in Docker a named volume is mounted here. Swap MediaStorage to S3 later.
    media_dir: str = "media"

    # The mail server for "Forgot your password?". Any SMTP server works. Without one,
    # dev writes emails to the log, and production doesn't offer a new password.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    # The sender's address, e.g. noreply@your-domain. The mail server must accept it.
    mail_from: str = ""

    @property
    def web_url(self) -> str:
        """Where people open the web app, for links in emails: the first CORS origin."""
        return self.cors_origins_list[0].rstrip("/")

    @property
    def is_dev(self) -> bool:
        return self.environment.lower() == "dev"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @model_validator(mode="after")
    def _normalize_database_url(self) -> "Settings":
        # Managed hosts (Render/Heroku) hand out postgres:// or postgresql:// URLs;
        # we use the psycopg 3 driver, so pin the dialect+driver explicitly.
        url = self.database_url
        if url.startswith("postgres://"):
            self.database_url = "postgresql+psycopg://" + url[len("postgres://"):]
        elif url.startswith("postgresql://"):
            self.database_url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return self

    @model_validator(mode="after")
    def _check_mail_config(self) -> "Settings":
        if bool(self.smtp_host) != bool(self.mail_from):
            raise ValueError("To send emails, set both SMTP_HOST and MAIL_FROM.")
        if self.mail_from:
            try:
                domain = Address(addr_spec=self.mail_from).domain
            except Exception:
                domain = ""
            if not domain:
                raise ValueError("MAIL_FROM must be only an address, e.g. noreply@example.com")
            if not self.cors_origins_list:
                raise ValueError("Links in emails need CORS_ORIGINS: the address of the web app.")
        return self

    @model_validator(mode="after")
    def _guard_production_config(self) -> "Settings":
        if "*" in self.cors_origins_list:
            raise ValueError('CORS_ORIGINS must list explicit origins, never "*".')
        if not self.is_dev:
            secret = self.api_jwt_secret
            if len(secret) < 32 or "change-me" in secret.lower():
                raise ValueError(
                    "API_JWT_SECRET must be a strong, non-default value (>=32 chars) "
                    "outside dev. Generate one with: openssl rand -hex 32"
                )
        return self


settings = Settings()
