"""Pydantic request/response schemas."""
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    display_name: str
    avatar_url: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Guest winner identifier (P-Guest) ---


class GuestPlayer(BaseModel):
    name: str
    hole_cards: list[str] = []
    hand_description: str | None = None


class GuestWinnerResult(BaseModel):
    players: list[GuestPlayer] = []
    community_cards: list[str] = []
    winner_name: str | None = None
    winning_hand: str | None = None
    tie: bool = False
    photo_quality: dict | None = None
    cards_detected: list[str] = []


class GuestEvaluateRequest(BaseModel):
    player1_cards: list[str]
    community_cards: list[str]
    player2_cards: list[str]
