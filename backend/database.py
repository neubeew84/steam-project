from sqlalchemy.orm import sessionmaker, Session
import os
from sqlalchemy import URL, create_engine
from collections.abc import Generator


DATABASE_URL = os.environ.get("DATABASE_URL") or URL.create(
    "postgresql+psycopg",
    username="gamevault",
    password=os.environ.get("POSTGRES_PASSWORD", "gamevault"),
    host=os.environ.get("POSTGRES_HOST", "localhost"),
    port=int(os.environ.get("POSTGRES_PORT", 5433)),
    database=os.environ.get("POSTGRES_DB", "gamevault_dev"),
).render_as_string(hide_password=False)
engine  = create_engine(DATABASE_URL)
session_factory = sessionmaker(bind = engine, expire_on_commit=False)

def get_db() -> Generator[Session, None, None]:
    with session_factory() as session:
        yield session
