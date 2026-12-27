from fastapi import HTTPException
from psycopg.errors import UniqueViolation
from models import UserGameORM, GameORM, UserORM, GenreEnum, PlayStatusEnum
from sqlalchemy import select
from sqlalchemy.orm import selectinload, Session
from sqlalchemy.exc import IntegrityError
from schemas import UserRegister, UserLogin, UserGameUpdate, UserUpdate
from security import hash_password, verify_password

def get_all_users(session: Session) -> list[UserORM]:
    query = select(UserORM).options(
        selectinload(UserORM.library)
        .joinedload(UserGameORM.game)
)
    return session.execute(query).scalars().all()

def get_user(session: Session, user_id: int) -> UserORM:
    query = (
        select(UserORM)
        .options(
            selectinload(UserORM.library)
            .joinedload(UserGameORM.game)
        )
        .where(UserORM.id == user_id)
    )

    user = session.scalar(query)

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="Игрок не найден"
        )

    return user

def update_user(session: Session, user: UserORM, payload: UserUpdate) -> UserORM:
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(user, field, value)

    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        
        if isinstance(exc.orig, UniqueViolation):
            raise HTTPException(
                status_code=409,
                detail="Имя пользователя или email уже заняты"
            ) from exc
        raise 
    return user

def delete_user(session: Session, user: UserORM) -> None:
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
    try:
        session.add(game)
        session.commit()
    except IntegrityError as exc:
        session.rollback()

        if isinstance(exc.orig, UniqueViolation):
            raise HTTPException(
                status_code=409,
                detail="Эта игра уже существует в каталоге"
            ) from exc
        raise 
    return game

def delete_game(session: Session, game_id: int) -> None:
    query = select(GameORM).where(GameORM.id == game_id)
    game = session.execute(query).scalar_one_or_none()

    if game is None:
        raise HTTPException(
            status_code=404,
            detail="Игра не существует"
        )

    session.delete(game)
    session.commit()

def get_user_library(session: Session, user_id: int) -> list[UserGameORM]:
    query = select(UserGameORM).options(selectinload(UserGameORM.game)).where(UserGameORM.user_id == user_id)
    library = session.execute(query).scalars().all()

    return library

def add_game_to_user(
        session: Session, 
        user_id: int, 
        game_id: int,  
        status: PlayStatusEnum = PlayStatusEnum.backlog,
        rating: int | None = None,
        hours_played: int = 0
    ) -> UserGameORM:
    game = session.get(GameORM, game_id)

    if game is None:
        raise HTTPException(status_code=404, detail="Игра не найдена")

    existing = session.execute(
        select(UserGameORM).where(
            UserGameORM.user_id == user_id,
            UserGameORM.game_id == game_id,
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Эта игра уже есть в библиотеке игрока")
    
    user_game = UserGameORM(
        user_id=user_id,
        game_id=game_id,
        rating=rating, 
        status=status, 
        hours_played=hours_played
    )
    try:
        session.add(user_game)
        session.commit()
    except IntegrityError as exc:
        session.rollback()

        if (
            isinstance(exc.orig, UniqueViolation)
            and exc.orig.diag.constraint_name == "uq_user_games_user_game"
        ):
            raise HTTPException(
                status_code=409,
                detail="Эта игра уже есть в библиотеке игрока"
            ) from exc
        raise 
    return user_game

def update_user_game(
        session: Session, 
        user_game: UserGameORM,
        payload: UserGameUpdate
    ) -> UserGameORM:
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(user_game, field, value)

    session.commit()
    return user_game
    

def delete_user_game(session: Session, payload: UserGameORM) -> None:
    session.delete(payload)
    session.commit()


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

def set_user_active(session: Session, admin_id: int, user: UserORM, is_active: bool) -> UserORM:
    if (user.id == admin_id) and (not is_active):
        raise HTTPException(
            status_code=403,
            detail="Нельзя заблокировать собственный аккаунт"
        )
    
    user.is_active = is_active
    session.commit()
    return user

def set_user_admin(session: Session, admin_id: int, user: UserORM, is_admin: bool) -> UserORM:
    if admin_id == user.id and (not is_admin):
        raise HTTPException(
            status_code=403,
            detail="Нельзя снять административные права с самого себя"
        )
    if not user.is_active and is_admin:
        raise HTTPException(
            status_code=403,
            detail="Нельзя назначить заблокированного пользователя администратором"
        )
    user.is_admin = is_admin
    session.commit()
    return user