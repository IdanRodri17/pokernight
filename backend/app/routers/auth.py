"""Auth endpoints: signup, login, a new password, and the authenticated /auth/me probe."""
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.schemas import (
    LoginRequest,
    PasswordResetAvailable,
    PasswordResetConfirm,
    PasswordResetRequest,
    SignupRequest,
    TokenResponse,
    UserOut,
)
from app.security import create_access_token, hash_password, verify_password
from app.services import limits, mail, password_reset

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(
    body: SignupRequest, request: Request, db: Session = Depends(get_db)
) -> TokenResponse:
    address = limits.visitor(request)
    limits.signups.check(address)
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email already registered"
        )
    user = User(
        email=email,
        password_hash=hash_password(body.password),
        display_name=body.display_name,
    )
    db.add(user)
    db.commit()
    limits.signups.count(address)
    db.refresh(user)
    return TokenResponse(
        access_token=create_access_token(user.id, user.password_version),
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = body.email.lower()
    limits.failed_logins.check(email)
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(body.password, user.password_hash):
        limits.failed_logins.count(email)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password"
        )
    return TokenResponse(
        access_token=create_access_token(user.id, user.password_version),
        user=UserOut.model_validate(user),
    )


@router.get("/password-reset", response_model=PasswordResetAvailable)
def can_reset_password() -> PasswordResetAvailable:
    """Whether this server can send emails. If not, the web app doesn't offer it."""
    return PasswordResetAvailable(available=mail.available())


@router.post("/password-reset", status_code=status.HTTP_202_ACCEPTED)
def ask_for_password_reset(
    body: PasswordResetRequest,
    request: Request,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
) -> None:
    """Email a link to choose a new password. The answer never tells whether there is an
    account, and neither does the time it takes: looking comes after answering."""
    if not mail.available():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="This server can't send emails yet.",
        )
    email = body.email.lower()
    address = limits.visitor(request)
    limits.reset_visitors.check(address)
    limits.reset_emails.check(email)
    limits.reset_visitors.count(address)
    limits.reset_emails.count(email)
    background.add_task(password_reset.send_link, db.get_bind(), email)


@router.post("/password-reset/confirm", status_code=status.HTTP_204_NO_CONTENT)
def set_new_password(body: PasswordResetConfirm, db: Session = Depends(get_db)) -> None:
    """Choose a new password with the token from the email."""
    try:
        user = password_reset.use_token(db, body.token, body.password)
    except password_reset.LinkRefused as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    # Whoever forgot a password has often guessed until the login page said to wait.
    limits.failed_logins.forget(user.email)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(user)
