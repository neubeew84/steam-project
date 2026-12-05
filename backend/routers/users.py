from fastapi import APIRouter, Depends, status
from schemas import UserRead, UserCreate
from sqlalchemy.orm import Session
from database import get_db
import crud

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("", response_model=list[UserRead])
def read_users(session: Session = Depends(get_db)):
    return crud.get_all_users(session)

@router.get("/{user_id}", response_model=UserRead)
def read_user(user_id: int, session: Session = Depends(get_db)):
    return crud.get_user(session, user_id)

@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, session: Session = Depends(get_db)):
    return crud.create_user(session, payload.username)

@router.patch("/{user_id}", response_model=UserRead)
def update_user(user_id: int, payload: UserCreate, session: Session = Depends(get_db)):
    return crud.update_user(session, user_id, payload.username)

@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, session: Session = Depends(get_db)):
    crud.delete_user(session, user_id)