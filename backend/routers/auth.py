from fastapi import APIRouter, Depends, status
from schemas import UserRegister, UserProfile
from sqlalchemy.orm import Session
from database import get_db
import crud

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserProfile, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_db)):
    return crud.register_user(session, payload)
