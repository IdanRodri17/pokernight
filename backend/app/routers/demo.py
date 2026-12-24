"""Looking around without an account: a table of your own, full of made-up friends."""
import logging
import secrets

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import DemoLogin
from app.services import limits
from app.services.demo import create_demo, delete_old_demos
from app.services.storage import MediaStorage, get_media_storage

log = logging.getLogger(__name__)

router = APIRouter(tags=["demo"])


@router.post("/demo", response_model=DemoLogin, status_code=status.HTTP_201_CREATED)
def start_demo(
    request: Request,
    db: Session = Depends(get_db),
    storage: MediaStorage = Depends(get_media_storage),
) -> DemoLogin:
    """Everybody gets their own copy, so nobody can spoil it for the next visitor."""
    address = limits.visitor(request)
    limits.demos.check(address)
    password = secrets.token_urlsafe(16)
    visitor = create_demo(db, password)
    db.commit()
    login = DemoLogin(email=visitor.email, password=password)
    limits.demos.count(address)
    _clean_up(db, storage)
    return login


def _clean_up(db: Session, storage: MediaStorage) -> None:
    """Every new demo clears away old ones, so no extra job is needed. If that fails, for
    example because somebody is still using one, the next demo tries again."""
    try:
        hands = delete_old_demos(db)
        db.commit()
        for hand in hands:
            storage.delete_prefix(f"hands/{hand}-")
    except (SQLAlchemyError, OSError):
        db.rollback()
        log.warning("Couldn't delete old demos", exc_info=True)
