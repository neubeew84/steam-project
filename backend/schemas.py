from pydantic import ConfigDict, BaseModel, Field, EmailStr, SecretStr, field_validator
from models import GenreEnum, PlayStatusEnum
from datetime import datetime

class GameCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=100)
    genre: GenreEnum
    release_year: int
    rawg_id: int | None = None
    cover_url: str | None = None

class GameRead(GameCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., ge=1)

class UserGameRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., ge=1)
    status: PlayStatusEnum
    rating: int | None = None
    hours_played: int
    game: GameRead

class UserGameCreate(BaseModel):
    user_id: int = Field(..., ge=1)
    game_id: int = Field(..., ge=1)
    status: PlayStatusEnum = PlayStatusEnum.backlog
    rating: int | None = Field(default = None, ge=0, le=10, description="Оценка от 0 до 10")
    hours_played: int = Field(default=0, ge=0)


class UserGameUpdate(BaseModel):
    status: PlayStatusEnum | None = None
    rating: int | None = Field(default = None, ge=0, le=10, description="Оценка от 0 до 10")
    hours_played: int | None = Field(default = None, ge=0)


class UserCreate(BaseModel):
    username: str = Field(..., min_length=2, max_length=20)

class UserRead(UserCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., ge=1)
    library: list[UserGameRead] = Field(default_factory=list)

class UserRegister(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(..., min_length=2, max_length=20)
    password: SecretStr = Field(..., min_length=8, max_length=128)
    email: EmailStr

    @field_validator("username", mode="after")
    @classmethod
    def check_username(cls, value: str) -> str:
        if any(char.isspace() for char in value):
            raise ValueError("Имя пользователя не должно содержать пробелы")

        return value

class UserLogin(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: SecretStr

class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    is_active: bool
    is_admin: bool
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"