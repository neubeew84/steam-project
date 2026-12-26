import pytest

from models import GameORM, UserGameORM, UserORM


@pytest.fixture
def entry(client, auth_headers, game_id):
    response = client.post(
        "/user-games",
        headers=auth_headers,
        json={
            "game_id": game_id,
            "status": "playing",
            "rating": 9,
            "hours_played": 15,
        },
    )

    assert response.status_code == 201, response.text

    return response.json()


# Проверка прав доступа для DELETE и PATCH

@pytest.mark.parametrize("method", ["DELETE", "PATCH"])
@pytest.mark.parametrize(
    "case, expected_code",
    [
        ("no_token", 401),
        ("blocked", 403),
        ("other_player", 404),
        ("missing", 404),
    ],
)
def test_entry_access(
    client,
    entry,
    auth_headers,
    test_user,
    db_session,
    second_player,
    method,
    case,
    expected_code,
):
    entry_id = entry["id"]
    headers = auth_headers

    if case == "no_token":
        headers = {}

    elif case == "blocked":
        user = db_session.get(UserORM, test_user["id"])
        user.is_active = False
        db_session.commit()

    elif case == "other_player":
        _, headers = second_player

    elif case == "missing":
        entry_id += 1000

    url = f"/user-games/{entry_id}"

    if method == "DELETE":
        response = client.delete(url, headers=headers)
    else:
        response = client.patch(
            url,
            headers=headers,
            json={"rating": 3}
        )

    assert response.status_code == expected_code, response.text

    if expected_code == 401:
        assert response.headers["WWW-Authenticate"] == "Bearer"

    db_session.expire_all()

    saved = db_session.get(UserGameORM, entry["id"])

    assert saved is not None
    assert saved.user_id == test_user["id"]
    assert saved.rating == entry["rating"]


# Удаление собственной записи

def test_delete_own_entry(
    client,
    entry,
    auth_headers,
    game_id,
    db_session
):
    url = f"/user-games/{entry['id']}"

    response = client.delete(url, headers=auth_headers)

    assert response.status_code == 204, response.text
    assert response.content == b""

    assert db_session.get(UserGameORM, entry["id"]) is None
    assert db_session.get(GameORM, game_id) is not None

    second_response = client.delete(url, headers=auth_headers)

    assert second_response.status_code == 404


# Удаление игры не затрагивает библиотеку другого игрока

def test_delete_keeps_other_library(
    client,
    entry,
    auth_headers,
    game_id,
    second_player,
):
    _, other_headers = second_player

    other = client.post(
        "/user-games",
        headers=other_headers,
        json={"game_id": game_id}
    )

    assert other.status_code == 201, other.text

    response = client.delete(
        f"/user-games/{entry['id']}",
        headers=auth_headers
    )

    assert response.status_code == 204

    library = client.get(
        "/user-games",
        headers=other_headers
    )

    assert library.status_code == 200
    assert library.json() == [other.json()]


# Успешное частичное обновление

@pytest.mark.parametrize(
    "changes",
    [
        {"status": "completed"},
        {"hours_played": 0},
        {"rating": 0},
        {"rating": 10},
        {"rating": None},
        {"hours_played": 35, "rating": 8},
    ],
)
def test_patch_own_entry(
    client,
    entry,
    auth_headers,
    changes
):
    response = client.patch(
        f"/user-games/{entry['id']}",
        headers=auth_headers,
        json=changes
    )

    assert response.status_code == 200, response.text

    expected = {**entry, **changes}

    assert response.json() == expected

    library = client.get(
        "/user-games",
        headers=auth_headers
    )

    assert library.status_code == 200
    assert library.json() == [expected]


# Проверка валидации при обновлении

@pytest.mark.parametrize(
    "invalid",
    [
        {"user_id": 999},
        {"game_id": 999},
        {"status": "unknown"},
        {"status": None},
        {"hours_played": -1},
        {"hours_played": None},
        {"rating": -1},
        {"rating": 11},
    ],
)
def test_patch_invalid_data(
    client,
    entry,
    auth_headers,
    invalid
):
    response = client.patch(
        f"/user-games/{entry['id']}",
        headers=auth_headers,
        json=invalid
    )

    assert response.status_code == 422, response.text

    library = client.get(
        "/user-games",
        headers=auth_headers
    )

    assert library.status_code == 200
    assert library.json() == [entry]