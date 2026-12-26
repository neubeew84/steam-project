from fastapi import APIRouter, Depends, status
from schemas import GameRead
from sqlalchemy.orm import Session
from database import get_db
import crud
from dependencies import UserAdminDep

router = APIRouter(prefix="/games", tags=["Games"])

@router.get("", response_model=list[GameRead])
def read_game(session: Session = Depends(get_db)):
    return crud.get_all_games(session)

@router.delete("/{game_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_game(game_id: int, user: UserAdminDep, session: Session = Depends(get_db)):
    crud.delete_game(session, game_id)