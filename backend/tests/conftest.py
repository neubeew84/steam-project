import os
import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

# Тестовые настройки
os.environ.update(
    DATABASE_URL="sqlite://",
    RAWG_API_KEY="test-only",
    SECRET_KEY=secrets.token_hex(32),
    ALGORITHM="HS256",
    ACCESS_TOKEN_EXPIRE_MINUTES="15",
)

from database import get_db
from main import app
from models import Base, GameORM, GenreEnum


@pytest.fixture
def db_engine():
    engine = create_engine(
        "sqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    try:
        Base.metadata.create_all(engine)
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def db_session(db_engine):
    with Session(db_engine, expire_on_commit=False) as session:
        yield session


@pytest.fixture
def client(db_engine, monkeypatch):
    def get_test_db():
        with Session(db_engine, expire_on_commit=False) as session:
            yield session

    monkeypatch.setitem(
        app.dependency_overrides,
        get_db,
        get_test_db
    )

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def account_data():
    return {
        "username": "Alex",
        "email": "alex@example.com",
        "password": "Only-for-tests-123!",
    }


@pytest.fixture
def test_user(client, account_data):
    response = client.post(
        "/auth/register",
        json=account_data
    )

    assert response.status_code == 201, response.text

    return response.json()


@pytest.fixture
def login_data(test_user, account_data):
    return {
        "email": test_user["email"],
        "password": account_data["password"]
    }


@pytest.fixture
def auth_headers(client, login_data):
    response = client.post(
        "/auth/login",
        json=login_data
    )

    assert response.status_code == 200

    token = response.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def second_player(client, account_data):
    data = {
        **account_data,
        "username": "Max",
        "email": "max@example.com"
    }

    registration = client.post(
        "/auth/register",
        json=data
    )

    assert registration.status_code == 201

    login = client.post(
        "/auth/login",
        json={
            "email": data["email"],
            "password": data["password"]
        }
    )

    assert login.status_code == 200

    token = login.json()["access_token"]

    return registration.json()["id"], {
        "Authorization": f"Bearer {token}"
    }


@pytest.fixture
def game_id(db_session):
    game = GameORM(
        id=42,
        title="Test game",
        genre=GenreEnum.indie,
        release_year=2025
    )

    db_session.add(game)
    db_session.commit()

    return game.id