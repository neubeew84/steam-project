import jwt
from pwdlib import PasswordHash
from datetime import datetime, timedelta, timezone
from config import settings
from jwt.exceptions import ExpiredSignatureError, InvalidTokenError
from fastapi import HTTPException, status

password_hasher = PasswordHash.recommended()

def hash_password(password: str) -> str:
    hashed_password = password_hasher.hash(password)
    return hashed_password

def verify_password(password: str, hashed_password: str) -> bool:
    check_password = password_hasher.verify(password, hashed_password)
    return check_password

def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": exp
    }

    jwt_token = jwt.encode(
        payload=payload, 
        key=settings.secret_key.get_secret_value(), 
        algorithm=settings.algorithm
    )

    return jwt_token

def validate_access_token(token: str) -> dict:
    secret_key = settings.secret_key.get_secret_value()
    
    try:
        payload = jwt.decode(
            jwt=token,
            key=secret_key,
            algorithms=[settings.algorithm],
            options={
                "require": ["sub", "iat", "exp"]
            }
        )
    except ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Срок действия токена истёк",
            headers={"WWW-Authenticate": "Bearer"}
        )
    except InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Недействительный токен",
            headers={"WWW-Authenticate": "Bearer"}
        )

    return payload