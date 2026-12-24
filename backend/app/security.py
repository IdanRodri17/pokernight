"""Password hashing (bcrypt) and API JWT minting/verification (HS256)."""
import datetime as dt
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


def create_access_token(user_id: uuid.UUID) -> str:
    now = dt.datetime.now(dt.UTC)
    payload = {"sub": str(user_id), "iat": now, "exp": now + TOKEN_TTL}
    return jwt.encode(payload, settings.api_jwt_secret, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> uuid.UUID:
    # Algorithm is pinned to prevent algorithm-confusion attacks.
    payload = jwt.decode(token, settings.api_jwt_secret, algorithms=[JWT_ALGORITHM])
    return uuid.UUID(payload["sub"])
