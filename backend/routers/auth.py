from fastapi import APIRouter, Depends, status
from schemas import UserRegister, UserProfile, TokenResponse, UserLogin
from sqlalchemy.orm import Session
from database import get_db
import crud
from security import create_access_token

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserProfile, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_db)):
    return crud.register_user(session, payload)

@router.post("/login", response_model=TokenResponse, status_code=status.HTTP_200_OK)
def login(payload: UserLogin, session: Session = Depends(get_db)):
    user = crud.authenticate_user(session, payload)
    token = create_access_token(user.id)
    return TokenResponse(access_token=token)

