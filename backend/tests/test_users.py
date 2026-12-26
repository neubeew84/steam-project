import pytest

from models import GameORM, UserGameORM, UserORM


# Успешное обновление профиля

@pytest.mark.parametrize(
    "changes",
    [
        {"username": "AlexNew"},
        {"email": "new@example.com"},
        {"username": "AlexNew", "email": "new@example.com"},
    ],
)
def test_update_me(client, test_user, auth_headers, changes):
    response = client.patch(
        "/users/me",
        headers=auth_headers,
        json=changes
    )

    assert response.status_code == 200, response.text

    expected = {**test_user, **changes}

    assert response.json() == expected

    profile = client.get("/users/me", headers=auth_headers)

    assert profile.json() == expected


# Проверка валидации профиля

@pytest.mark.parametrize(
    "data",
    [
        {"username": None},
        {"email": None},
        {"username": "A"},
        {"username": "A" * 21},
        {"username": "Alex Smith"},
        {"email": "wrong"},
        {"is_admin": True},
        {"is_active": False},
        {"id": 999},
        {"password": "NewPassword123!"},
        {"created_at": "2025-01-01T00:00:00Z"},
    ],
)
def test_invalid_profile(
    client,
    test_user,
    auth_headers,
    data
):
    response = client.patch(
        "/users/me",
        headers=auth_headers,
        json=data
    )

    assert response.status_code == 422, response.text

    profile = client.get("/users/me", headers=auth_headers)

    assert profile.json() == test_user


# Проверка доступа без токена и после блокировки

@pytest.mark.parametrize("method", ["PATCH", "DELETE"])
@pytest.mark.parametrize("blocked", [False, True])
def test_profile_access(
    client,
    auth_headers,
    test_user,
    db_session,
    method,
    blocked
):
    if blocked:
        user = db_session.get(UserORM, test_user["id"])
        user.is_active = False
        db_session.commit()

    headers = auth_headers if blocked else {}

    if method == "PATCH":
        response = client.patch(
            "/users/me",
            headers=headers,
            json={"username": "New"}
        )
    else:
        response = client.delete(
            "/users/me",
            headers=headers
        )

    assert response.status_code == (403 if blocked else 401)

    db_session.expire_all()

    saved = db_session.get(UserORM, test_user["id"])

    assert saved is not None
    assert saved.username == test_user["username"]


# Проверка уникальности имени и email

@pytest.mark.parametrize("field", ["username", "email"])
def test_profile_conflict(
    client,
    test_user,
    auth_headers,
    second_player,
    db_session,
    field
):
    if db_session.get_bind().dialect.name != "postgresql":
        pytest.skip("Обработка UniqueViolation требует PostgreSQL")

    _, other_headers = second_player

    other = client.get(
        "/users/me",
        headers=other_headers
    ).json()

    response = client.patch(
        "/users/me",
        headers=auth_headers,
        json={field: other[field]}
    )

    assert response.status_code == 409, response.text

    profile = client.get("/users/me", headers=auth_headers)

    assert profile.json() == test_user


# Удаление аккаунта и проверка каскадного удаления

def test_delete_me(
    client,
    auth_headers,
    test_user,
    second_player,
    game_id,
    db_session
):
    _, other_headers = second_player

    entries = []

    for headers in (auth_headers, other_headers):
        result = client.post(
            "/user-games",
            headers=headers,
            json={"game_id": game_id}
        )

        assert result.status_code == 201, result.text

        entries.append(result.json())

    response = client.delete(
        "/users/me",
        headers=auth_headers
    )

    assert response.status_code == 204, response.text
    assert response.content == b""

    # Аккаунт удалён
    assert db_session.get(UserORM, test_user["id"]) is None

    # Личная библиотека удалена
    assert db_session.get(UserGameORM, entries[0]["id"]) is None

    # Игра осталась в общем каталоге
    assert db_session.get(GameORM, game_id) is not None

    # Старый JWT больше не даёт доступ
    profile = client.get("/users/me", headers=auth_headers)

    assert profile.status_code == 401

    # Библиотека другого игрока сохранилась
    library = client.get("/user-games", headers=other_headers)

    assert library.json() == [entries[1]]