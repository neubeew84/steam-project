from fastapi import APIRouter, Depends, status
from schemas import UserGameRead, UserGameCreate, UserGameUpdate
import crud
from database import get_db
from sqlalchemy.orm import Session

router = APIRouter(prefix="/user-games", tags=["User-Game"])

@router.post("", response_model=UserGameRead, status_code=status.HTTP_201_CREATED)
def add_user_game(payload: UserGameCreate, session: Session = Depends(get_db)):
    return crud.add_game_to_user(
        session, 
        payload.user_id, 
        payload.game_id,
        payload.status,
        payload.rating,
        payload.hours_played
    )

@router.patch("/{user_game_id}", response_model= UserGameRead)
def user_game_update(user_game_id: int, payload: UserGameUpdate, session: Session = Depends(get_db)):
    return crud.update_user_game(
            session, user_game_id, 
            status=payload.status, 
            rating=payload.rating, 
            hours_played=payload.hours_played
        )

@router.delete("/{user_game_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_game(user_game_id: int, session: Session = Depends(get_db)):
    crud.delete_user_game(session, user_game_id)
