"""A way back in for people who forgot their password: a link that works once."""
import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import Engine, delete, select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.models.password_reset import PasswordReset
from app.models.user import User
from app.security import hash_password, hash_reset_token, new_reset_token
from app.services import mail

log = logging.getLogger(__name__)

LINK_WORKS_FOR = timedelta(hours=1)
# After that we still know for a day why an old link doesn't work any more.
REMEMBERED_FOR = timedelta(days=1)

MESSAGE = """\
Somebody asked for a new password for your PokerNight account. If it was you, \
choose one here:

{link}

The link works once, and for one hour.

If it wasn't you, you don't have to do anything. Your password stays as it is.
"""


class LinkRefused(Exception):
    """Says why, in words for the person who opened the link."""


def send_link(engine: Engine, email: str) -> None:
    """Runs after the request was answered, so it needs a database session of its own."""
    now = datetime.now(UTC)
    with Session(engine) as db:
        db.execute(delete(PasswordReset).where(PasswordReset.expires_at < now - REMEMBERED_FOR))
        # The addresses of guests and demo accounts are made up, so an email would bounce.
        user = db.scalar(
            select(User).where(
                User.email == email, User.is_guest.is_(False), User.is_demo.is_(False)
            )
        )
        if user is not None:
            token = new_reset_token()
            db.add(
                PasswordReset(
                    user_id=user.id,
                    token_hash=hash_reset_token(token),
                    expires_at=now + LINK_WORKS_FOR,
                )
            )
        db.commit()
    if user is None:
        return
    # Behind the "#", so that the token never reaches the log of a server.
    link = f"{settings.web_url}/reset-password#{token}"
    try:
        mail.send(email, "Choose a new password", MESSAGE.format(link=link))
    except mail.MailError as exc:
        log.error("Couldn't send the email for a new password: %s", exc)


def use_token(db: Session, token: str, password: str) -> User:
    """Set a new password, which ends all sessions and all other links. The caller commits."""
    now = datetime.now(UTC)
    this_link = PasswordReset.token_hash == hash_reset_token(token)
    # Checking and using it are one step, or two requests at once could both use it.
    user_id = db.scalar(
        update(PasswordReset)
        .where(this_link, PasswordReset.used_at.is_(None), PasswordReset.expires_at > now)
        .values(used_at=now)
        .returning(PasswordReset.user_id)
        .execution_options(synchronize_session=False)
    )
    if user_id is None:
        link = db.scalar(select(PasswordReset).where(this_link))
        if link is None:
            raise LinkRefused("This link isn't right. Open it from the email once more.")
        if link.used_at is not None:
            raise LinkRefused("This link was used already, or replaced by a newer password.")
        raise LinkRefused("This link is too old. It worked for one hour.")

    db.execute(
        update(User)
        .where(User.id == user_id)
        .values(
            password_hash=hash_password(password),
            password_version=User.password_version + 1,
        )
    )
    db.execute(
        update(PasswordReset)
        .where(PasswordReset.user_id == user_id, PasswordReset.used_at.is_(None))
        .values(used_at=now)
        .execution_options(synchronize_session=False)
    )
    return db.scalars(select(User).where(User.id == user_id)).one()
