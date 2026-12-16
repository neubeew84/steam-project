from sqlalchemy.orm import Mapped, mapped_column, DeclarativeBase, relationship
from sqlalchemy import ForeignKey
import enum 


class Base(DeclarativeBase):
    id: Mapped[int] = mapped_column(primary_key=True)

class GenreEnum(enum.Enum):
    rpg = "rpg"
    shooter = "shooter"
    strategy = "strategy"
    indie = "indie"

class PlayStatusEnum(enum.Enum):
    backlog = "backlog"
    playing = "playing"
    completed = "completed"
    dropped = "dropped"

class UserORM(Base):
    __tablename__ = "users"

    username: Mapped[str] 
    games: Mapped[list["GameORM"]] = relationship(back_populates="users", secondary="user_games", viewonly=True)
    library: Mapped[list["UserGameORM"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class GameORM(Base):
    __tablename__ = "games"

    title: Mapped[str]
    genre: Mapped[GenreEnum]    
    release_year: Mapped[int]
    users: Mapped[list["UserORM"]] = relationship(back_populates="games", secondary="user_games", viewonly=True)
    user_links: Mapped[list["UserGameORM"]] = relationship(
        back_populates="game", cascade="all, delete-orphan"
    )
    rawg_id: Mapped[int | None] = mapped_column(unique=True)
    cover_url: Mapped[str | None]

class UserGameORM(Base):
    __tablename__ = "user_games"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id", ondelete="CASCADE"))
    status: Mapped[PlayStatusEnum] = mapped_column(default=PlayStatusEnum.backlog)
    rating: Mapped[int | None]
    hours_played: Mapped[int] = mapped_column(default=0) 
    user: Mapped["UserORM"] = relationship(back_populates="library")
    game: Mapped["GameORM"] = relationship(back_populates="user_links")