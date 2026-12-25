from pwdlib import PasswordHash

password_hasher = PasswordHash.recommended()

def hash_password(password: str) -> str:
    hashed_password = password_hasher.hash(password)
    return hashed_password

def verify_password(password: str, hashed_password: str) -> bool:
    check_password = password_hasher.verify(password, hashed_password)
    return check_password