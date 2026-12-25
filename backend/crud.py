from fastapi import HTTPException
from psycopg.errors import UniqueViolation
from models import UserGameORM, GameORM, UserORM, GenreEnum, PlayStatusEnum
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload, Session
from sqlalchemy.exc import IntegrityError
from schemas import UserRegister, UserLogin
from security import hash_password, verify_password

def get_all_users(session: Session) -> list[UserORM]:
    query = select(UserORM).options(selectinload(UserORM.games))
    return session.execute(query).scalars().all()

def get_user(session: Session, user_id: int) -> UserORM:
    user = session.get(UserORM, user_id, options=[selectinload(UserORM.games)])

    if user is None:
        raise HTTPException(status_code=404, detail="Игрок не найден")
    return user

def create_user(session: Session, username: str) -> UserORM:
    new_user = UserORM(username=username)

    session.add(new_user)
    session.commit()

    return new_user

def update_user(session: Session, user_id: int, new_username: str) -> UserORM:
    query = (
        update(UserORM)
        .where(UserORM.id == user_id)
        .values(username = new_username)
        .returning(UserORM)
    )

    user = session.execute(query).scalar_one_or_none()

    if user is None:
        raise HTTPException(status_code=404, detail="Игрок не найден")
    session.commit()
    return user

def delete_user(session: Session, user_id: int) -> None:
    user = session.get(UserORM, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Игрок не найден")
    session.delete(user)
    session.commit()

def get_all_games(session: Session) -> list[GameORM]:
    game = select(GameORM)
    return session.execute(game).scalars().all()

def create_game(session: Session, title: str, genre: GenreEnum, release_year: int, rawg_id: int | None = None, cover_url: str | None = None) -> GameORM:
    game = GameORM(
        title=title,
        genre = genre,
        release_year = release_year,
        rawg_id=rawg_id,
        cover_url=cover_url
    )
    session.add(game)
    session.commit()
    return game

def delete_game(session: Session, game_id: int) -> None:
    game = session.get(GameORM, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Игра не найдена")
    session.delete(game)
    session.commit()

def add_game_to_user(
        session: Session, 
        user_id: int, 
        game_id: int,  
        status: PlayStatusEnum = PlayStatusEnum.backlog,
        rating: int | None = None,
        hours_played: int = 0
        ) -> UserGameORM:
    user = session.get(UserORM, user_id)
    game = session.get(GameORM, game_id)

    if user is None or game is None:
        raise HTTPException(status_code=404, detail="Игра или игрок не найдена")

    existing = session.execute(
        select(UserGameORM).where(
            UserGameORM.user_id == user_id,
            UserGameORM.game_id == game_id,
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=400, detail="Эта игра уже есть в библиотеке игрока")
    
    user_game = UserGameORM(
        user_id=user_id,
        game_id=game_id,
        rating=rating, 
        status=status, 
        hours_played=hours_played)
    session.add(user_game)
    session.commit()
    return user_game

def delete_user_game(session: Session, user_game_id: int) -> None:
    user_game = session.get(UserGameORM, user_game_id)
    if user_game is None:
        raise HTTPException(status_code=404, detail="Игра или игрок не найдена")
    session.delete(user_game)
    session.commit()

def update_user_game(
        session: Session, 
        user_game_id: int,  
        status: PlayStatusEnum | None = None, 
        rating: int | None = None,
        hours_played: int | None = None) -> UserGameORM:
    user_game = session.get(UserGameORM, user_game_id)

    if user_game is None:
        raise HTTPException(status_code=404, detail="Запись в библиотеке не найдена")

    if rating is not None:
        user_game.rating = rating
    if status is not None:
        user_game.status = status
    if hours_played is not None:
        user_game.hours_played = hours_played

    session.commit()
    return user_game

def get_game_by_title(session: Session, title: str) -> GameORM | None:
    game = select(GameORM).where(GameORM.title == title)

    return session.execute(game).scalar_one_or_none()

def get_game_by_rawg_id(session: Session, rawg_id: int) -> GameORM | None:
    game = select(GameORM).where(GameORM.rawg_id == rawg_id)

    return session.execute(game).scalar_one_or_none()

def register_user(session: Session, payload: UserRegister) -> UserORM:
    hashed_password = hash_password(payload.password.get_secret_value())
    user = UserORM(
        username=payload.username,
        hashed_password=hashed_password,
        email=payload.email
    )
    try:
        session.add(user)
        session.commit()
    except IntegrityError as exc:
        session.rollback()

        if isinstance(exc.orig, UniqueViolation):
            raise HTTPException(
                status_code=409,
                detail="Пользователь уже существует"
            ) from exc
        raise 
    return user

def authenticate_user(session: Session, payload: UserLogin) -> UserORM:
    query = select(UserORM).where(UserORM.email == payload.email)
    user = session.execute(query).scalar_one_or_none()
    if user is None:
            raise HTTPException(
                status_code=401,
                detail="Неверный email или пароль"
            ) 
    check_password = verify_password(payload.password.get_secret_value(), user.hashed_password)
    if not check_password:
        raise HTTPException(
            status_code=401,
            detail="Неверный email или пароль"
        ) 
    if not user.is_active:
        raise HTTPException(
            status_code=403,
        ) 

    return user