from fastapi import APIRouter, Depends, status
from schemas import UserGameRead, UserGameCreate, UserGameUpdate
import crud
from database import get_db
from sqlalchemy.orm import Session
from dependencies import CurrentUser, UserGameDep

router = APIRouter(prefix="/user-games", tags=["User-Game"])

@router.get("", response_model=list[UserGameRead], status_code=status.HTTP_200_OK)
def get_user_game(user: CurrentUser, session : Session = Depends(get_db)):
    return crud.get_user_library(session, user.id)

@router.post("", response_model=UserGameRead, status_code=status.HTTP_201_CREATED)
def add_user_game(payload: UserGameCreate, user: CurrentUser, session: Session = Depends(get_db)):
    return crud.add_game_to_user(
        session, 
        user.id, 
        payload.game_id,
        payload.status,
        payload.rating,
        payload.hours_played
    )

@router.patch("/{user_game_id}", response_model= UserGameRead)
def user_game_update(user_game: UserGameDep, payload: UserGameUpdate, session: Session = Depends(get_db)):
    return crud.update_user_game(session, user_game, payload)

@router.delete("/{user_game_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_game(user_game: UserGameDep, session: Session = Depends(get_db)):
    crud.delete_user_game(session, user_game)