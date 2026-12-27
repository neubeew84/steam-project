from fastapi import APIRouter, Depends, status
from schemas import UserProfile
from sqlalchemy.orm import Session
from database import get_db
import crud
from dependencies import UserAdminDep, TargetUserDep

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.patch("/users/{user_id}/block", response_model=UserProfile, status_code=status.HTTP_200_OK)
def block_user(admin: UserAdminDep, user: TargetUserDep, session: Session = Depends(get_db)):
    return crud.set_user_active(session, admin.id, user, False) 

@router.patch("/users/{user_id}/unblock", response_model=UserProfile, status_code=status.HTTP_200_OK)
def unblock_user(admin: UserAdminDep, user: TargetUserDep, session: Session = Depends(get_db)):
    return crud.set_user_active(session, admin.id, user, True)

@router.patch("/users/{user_id}/promote", response_model=UserProfile, status_code=status.HTTP_200_OK)
def set_admin(admin: UserAdminDep, user: TargetUserDep, session: Session = Depends(get_db)):
    return crud.set_user_admin(session, admin.id, user, True)

@router.patch("/users/{user_id}/demote", response_model=UserProfile, status_code=status.HTTP_200_OK)
def set_admin(admin: UserAdminDep, user: TargetUserDep, session: Session = Depends(get_db)):
    return crud.set_user_admin(session, admin.id, user, False)