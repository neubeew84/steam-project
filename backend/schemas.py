from pydantic import ConfigDict, BaseModel
from models import GenreEnum, PlayStatusEnum

class GameCreate(BaseModel):
    title: str
    genre: GenreEnum
    release_year: int

class GameRead(GameCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    # users: list[UserRead] = []

class UserCreate(BaseModel):
    username: str

class UserGameCreate(BaseModel):
    user_id: int
    game_id: int
    status: PlayStatusEnum = PlayStatusEnum.backlog
    rating: int | None = None
    hours_played: int = 0

class UserGameRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: PlayStatusEnum
    rating: int | None = None
    hours_played: int

class UserGameUpdate(BaseModel):
    status: PlayStatusEnum | None = None
    rating: int | None = None
    hours_played: int | None = None

class LibraryItemRead(UserGameRead):
    game: GameRead

class UserRead(UserCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    games: list[GameRead] = []
    library: list[LibraryItemRead]
