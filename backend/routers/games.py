from fastapi import APIRouter, Depends, status
from schemas import GameRead, GameCreate
from sqlalchemy.orm import Session
from database import get_db
import crud

router = APIRouter(prefix="/games", tags=["Games"])

@router.get("", response_model=list[GameRead])
def read_game(session: Session = Depends(get_db)):
    return crud.get_all_games(session)

@router.post("", response_model=GameRead, status_code=status.HTTP_201_CREATED)
def create_game(payload: GameCreate, session: Session = Depends(get_db)):
    return crud.create_game(session, payload.title, payload.genre, payload.release_year)

@router.delete("/{game_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_game(game_id: int, session: Session = Depends(get_db)):
    crud.delete_game(session, game_id)