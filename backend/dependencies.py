from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Annotated
from sqlalchemy.orm import Session
from database import get_db
from models import UserORM, UserGameORM
from security import validate_access_token
from sqlalchemy import select

bearer_schema = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_schema)],
    session: Session = Depends(get_db)
) -> UserORM:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется авторизация",
            headers={"WWW-Authenticate": "Bearer"}
        )

    payload = validate_access_token(credentials.credentials)
    try:
        user_id = int(payload.get("sub"))
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Недействительный токен",
            headers={"WWW-Authenticate": "Bearer"}
        )

    if user_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Недействительный токен",
            headers={"WWW-Authenticate": "Bearer"}
        )

    user = session.get(UserORM, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Пользователь не существует",
            headers={"WWW-Authenticate": "Bearer"}
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Пользователь заблокирован",
        )

    return user

CurrentUser = Annotated[UserORM, Depends(get_current_user)]

def get_user_game_or_404(user_game_id: int, user: CurrentUser, session: Session = Depends(get_db)) -> UserGameORM:
    query = select(UserGameORM).where(
        UserGameORM.id == user_game_id,
        UserGameORM.user_id == user.id
    )
    user_game = session.execute(query).scalar_one_or_none()
    if user_game is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Запись отсутствует или принадлежит другому игроку"
        )

    return user_game

UserGameDep = Annotated[UserGameORM, Depends(get_user_game_or_404)]

def get_current_admin(user: CurrentUser) -> UserORM:
    if user.is_admin:
        return user

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Требуются права администратора"
    )

UserAdminDep = Annotated[UserORM, Depends(get_current_admin)]

def get_user_or_404(user_id: int, session: Session = Depends(get_db)) -> UserORM:
    user = session.get(UserORM, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден"
        )

    return user

TargetUserDep = Annotated[UserORM, Depends(get_user_or_404)]