import pytest

from models import UserORM


@pytest.fixture
def admin(second_player, db_session):
    # Второй игрок становится администратором после входа
    admin_id, headers = second_player

    user = db_session.get(UserORM, admin_id)
    user.is_admin = True
    db_session.commit()

    return admin_id, headers


# Проверка прав доступа

@pytest.mark.parametrize("action", ["block", "unblock"])
def test_admin_access(
    client,
    test_user,
    second_player,
    db_session,
    action
):
    player_id, headers = second_player

    target = db_session.get(UserORM, test_user["id"])
    target.is_active = action == "block"
    db_session.commit()

    missing_id = max(target.id, player_id) + 1

    for user_id in (target.id, missing_id):
        url = f"/admin/users/{user_id}/{action}"

        guest = client.patch(url)

        assert guest.status_code == 401
        assert guest.headers["WWW-Authenticate"] == "Bearer"

        response = client.patch(url, headers=headers)

        assert response.status_code == 403

    db_session.refresh(target)

    assert target.is_active == (action == "block")


# Несуществующий пользователь

@pytest.mark.parametrize("action", ["block", "unblock"])
def test_missing_target(client, admin, action):
    admin_id, headers = admin

    response = client.patch(
        f"/admin/users/{admin_id + 1}/{action}",
        headers=headers
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Пользователь не найден"


# Администратор не может заблокировать себя

def test_admin_cannot_block_self(
    client,
    admin,
    db_session
):
    admin_id, headers = admin

    response = client.patch(
        f"/admin/users/{admin_id}/block",
        headers=headers
    )

    assert response.status_code == 403

    db_session.expire_all()

    assert db_session.get(UserORM, admin_id).is_active is True

    profile = client.get(
        "/users/me",
        headers=headers
    )

    assert profile.status_code == 200


# Заблокированный администратор или администратор,
# у которого отозвали права

@pytest.mark.parametrize("action", ["block", "unblock"])
@pytest.mark.parametrize("change", ["blocked", "role_removed"])
def test_admin_loses_access(
    client,
    admin,
    test_user,
    db_session,
    change,
    action
):
    admin_id, headers = admin

    actor = db_session.get(UserORM, admin_id)
    target = db_session.get(UserORM, test_user["id"])

    target.is_active = action == "block"

    if change == "blocked":
        actor.is_active = False
    else:
        actor.is_admin = False

    db_session.commit()

    response = client.patch(
        f"/admin/users/{target.id}/{action}",
        headers=headers
    )

    assert response.status_code == 403

    db_session.refresh(target)

    assert target.is_active == (action == "block")


# Успешная блокировка и разблокировка

def test_block_and_unblock(
    client,
    admin,
    test_user,
    auth_headers,
    login_data,
    db_session
):
    admin_id, headers = admin
    user_id = test_user["id"]

    profile = client.get(
        "/users/me",
        headers=auth_headers
    )

    assert profile.status_code == 200

    for action, active in [("block", False), ("unblock", True)]:
        url = f"/admin/users/{user_id}/{action}"

        # Проверка повторного выполнения операции

        for _ in range(2):
            response = client.patch(
                url,
                headers=headers
            )

            assert response.status_code == 200, response.text

            assert response.json() == {
                **test_user,
                "is_active": active
            }

        db_session.expire_all()

        assert db_session.get(UserORM, user_id).is_active is active
        assert db_session.get(UserORM, admin_id).is_active is True

        login = client.post(
            "/auth/login",
            json=login_data
        )

        if not active:
            assert login.status_code == 403

            profile = client.get(
                "/users/me",
                headers=auth_headers
            )

            assert profile.status_code == 403

        else:
            assert login.status_code == 200

            token = login.json()["access_token"]

            profile = client.get(
                "/users/me",
                headers={"Authorization": f"Bearer {token}"}
            )

            assert profile.status_code == 200
            assert profile.json() == test_user