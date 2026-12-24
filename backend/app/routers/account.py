"""Your account is yours: take everything with you, or leave for good."""
import json

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.schemas import AccountDeletion, AccountDeletionPreview, TableHandover
from app.security import verify_password
from app.services import limits
from app.services.account_deletion import delete_account, handovers
from app.services.account_export import export_account
from app.services.storage import MediaStorage, get_media_storage

router = APIRouter(prefix="/me", tags=["account"])


@router.get("/export")
def export_my_data(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> Response:
    """Everything the app knows about you, as a JSON file."""
    return Response(
        content=json.dumps(export_account(db, user), ensure_ascii=False, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="my-pokernight-data.json"'},
    )


@router.get("/deletion", response_model=AccountDeletionPreview)
def preview_deletion(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> AccountDeletionPreview:
    """What would happen to the tables you host."""
    return AccountDeletionPreview(
        tables=[
            TableHandover(table=table.name, new_host=host.display_name if host else None)
            for table, host in handovers(db, user)
        ]
    )


@router.post("/deletion", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_account(
    body: AccountDeletion,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: MediaStorage = Depends(get_media_storage),
) -> None:
    """Delete your account. There is no way back, so it takes your password."""
    # Guessing here and guessing at the login page count together.
    limits.failed_logins.check(user.email)
    if not verify_password(body.password, user.password_hash):
        limits.failed_logins.count(user.email)
        # Not a 401: the login itself is fine, and the app would sign you out.
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="That isn't your password"
        )
    hands = delete_account(db, user)
    db.commit()
    for hand in hands:
        storage.delete_prefix(f"hands/{hand}-")
