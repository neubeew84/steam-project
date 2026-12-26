from fastapi import APIRouter, Depends, status
from schemas import UserRead, UserCreate, UserProfile, UserUpdate
from sqlalchemy.orm import Session
from database import get_db
import crud
from dependencies import CurrentUser

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("/me", response_model=UserProfile, status_code=status.HTTP_200_OK)
def user_profile(user: CurrentUser):
    return user

@router.get("", response_model=list[UserRead])
def read_users(user: CurrentUser, session: Session = Depends(get_db)):
    return crud.get_all_users(session)

@router.get("/{user_id}", response_model=UserRead)
def read_user(user_id: int, user: CurrentUser, session: Session = Depends(get_db)):
    return crud.get_user(session, user_id)


@router.patch("/me", response_model=UserProfile, status_code=status.HTTP_200_OK)
def update_user(user: CurrentUser, payload: UserUpdate, session: Session = Depends(get_db)):
    return crud.update_user(session, user, payload)

@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user: CurrentUser, session: Session = Depends(get_db)):
    crud.delete_user(session, user)