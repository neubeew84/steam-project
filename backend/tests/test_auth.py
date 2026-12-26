import pytest

from config import settings
from models import UserORM
from security import verify_password


def test_get_me_without_token(client):
    response = client.get("/users/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Требуется авторизация"
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_get_me_with_invalid_token(client):
    headers = {"Authorization": "Bearer 1234"}

    response = client.get("/users/me", headers=headers)

    assert response.status_code == 401
    assert response.json()["detail"] == "Недействительный токен"
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_register_returns_profile_and_stores_hash(
    test_user,
    account_data,
    db_session
):
    assert test_user["username"] == account_data["username"]
    assert test_user["email"] == account_data["email"]
    assert test_user["is_active"] is True
    assert test_user["is_admin"] is False

    assert "password" not in test_user
    assert "hashed_password" not in test_user

    row = db_session.get(UserORM, test_user["id"])

    assert row is not None
    assert row.hashed_password != account_data["password"]

    assert verify_password(
        account_data["password"],
        row.hashed_password
    )


@pytest.mark.parametrize(
    "field,value",
    [
        ("username", "Alex Smith"),
        ("email", "invalid-email"),
        ("password", "short"),
        ("is_admin", True),
    ]
)
def test_register_rejects_invalid_data(
    client,
    account_data,
    field,
    value
):
    response = client.post(
        "/auth/register",
        json={**account_data, field: value}
    )

    assert response.status_code == 422

    assert any(
        error["loc"][-1] == field
        for error in response.json()["detail"]
    )


def test_login_returns_bearer_token(client, login_data):
    response = client.post(
        "/auth/login",
        json=login_data
    )

    assert response.status_code == 200

    body = response.json()

    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str)
    assert body["access_token"]


@pytest.mark.parametrize(
    "change",
    [
        {"password": "wrong-password"},
        {"email": "unknown@example.com"},
    ]
)
def test_login_with_wrong_credentials(
    client,
    login_data,
    change
):
    response = client.post(
        "/auth/login",
        json={**login_data, **change}
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Неверный email или пароль"


def test_get_me_returns_signed_in_profile(
    client,
    test_user,
    auth_headers
):
    response = client.get(
        "/users/me",
        headers=auth_headers
    )

    assert response.status_code == 200
    assert response.json() == test_user


def test_get_me_with_expired_token(
    client,
    login_data,
    monkeypatch
):
    monkeypatch.setattr(
        settings,
        "access_token_expire_minutes",
        -1
    )

    login = client.post(
        "/auth/login",
        json=login_data
    )

    assert login.status_code == 200

    token = login.json()["access_token"]

    response = client.get(
        "/users/me",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Срок действия токена истёк"
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_blocking_user_stops_session_and_login(
    client,
    auth_headers,
    test_user,
    login_data,
    db_session
):
    user = db_session.get(UserORM, test_user["id"])

    user.is_active = False
    db_session.commit()

    profile_response = client.get(
        "/users/me",
        headers=auth_headers
    )

    login_response = client.post(
        "/auth/login",
        json=login_data
    )

    assert profile_response.status_code == 403
    assert login_response.status_code == 403


def test_deleted_user_loses_access(
    client,
    auth_headers,
    test_user,
    db_session
):
    user = db_session.get(UserORM, test_user["id"])

    db_session.delete(user)
    db_session.commit()

    response = client.get(
        "/users/me",
        headers=auth_headers
    )

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"