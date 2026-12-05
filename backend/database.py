from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy import create_engine
from collections.abc import Generator


DATABASE_URL = "sqlite:///gamevault.db"
engine  = create_engine(DATABASE_URL)
session_factory = sessionmaker(bind = engine, expire_on_commit=False)

def get_db() -> Generator[Session, None, None]:
    with session_factory() as session:
        yield session