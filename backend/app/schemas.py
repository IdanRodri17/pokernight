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


# --- Groups & membership (Phase 1, Step 3) ---


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    currency: str = Field(default="ILS", min_length=3, max_length=3)


class GroupJoin(BaseModel):
    invite_code: str = Field(min_length=1, max_length=16)


class GroupUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    currency: str | None = Field(default=None, min_length=3, max_length=3)


class GroupOut(BaseModel):
    id: uuid.UUID
    name: str
    invite_code: str
    currency: str
    role: str | None = None  # the caller's role in this group


class GroupMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    display_name: str
    role: str
    status: str


class GroupDetail(BaseModel):
    id: uuid.UUID
    name: str
    invite_code: str
    currency: str
    members: list[GroupMemberOut] = []
