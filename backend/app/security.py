"""Password hashing (bcrypt) and API JWT minting/verification (HS256)."""
import datetime as dt
import hashlib
import secrets
import uuid

import bcrypt
import jwt

from app.config import settings

JWT_ALGORITHM = "HS256"
# As long as the web session. A week was too short for a weekly game: the token
# ran out just before the next one.
TOKEN_TTL = dt.timedelta(days=30)


def _pw_bytes(password: str) -> bytes:
    # bcrypt only considers the first 72 bytes; truncate explicitly so long
    # passwords hash/verify consistently instead of raising.
    return password.encode("utf-8")[:72]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_pw_bytes(password), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(_pw_bytes(password), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: uuid.UUID, password_version: int) -> str:
    now = dt.datetime.now(dt.UTC)
    payload = {"sub": str(user_id), "pwv": password_version, "iat": now, "exp": now + TOKEN_TTL}
    return jwt.encode(payload, settings.api_jwt_secret, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> tuple[uuid.UUID, int]:
    """Whose token it is, and the version of their password it was made for."""
    # Algorithm is pinned to prevent algorithm-confusion attacks.
    payload = jwt.decode(token, settings.api_jwt_secret, algorithms=[JWT_ALGORITHM])
    # Tokens from before passwords had versions carry none. They belong to the first one.
    return uuid.UUID(payload["sub"]), payload.get("pwv", 0)


def new_reset_token() -> str:
    # Letters and digits only: mail programs leave a "-" at the end out of a link.
    return secrets.token_hex(32)


def hash_reset_token(token: str) -> str:
    # Not bcrypt: nobody can guess 256 random bits, and a plain hash can be looked up.
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
