import pytest

from models import UserORM


@pytest.fixture
def role_admin(second_player, db_session):
    admin_id, headers = second_player

    admin = db_session.get(UserORM, admin_id)
    admin.is_admin = True

    db_session.commit()

    return admin_id, headers


# Проверка прав доступа

@pytest.mark.parametrize("action", ["promote", "demote"])
def test_role_access(
    client,
    action,
    test_user,
    second_player,
    db_session
):
    player_id, headers = second_player

    target = db_session.get(UserORM, test_user["id"])

    initial_role = action == "demote"
    target.is_admin = initial_role

    db_session.commit()

    missing_id = max(player_id, target.id) + 1

    for user_id in (target.id, missing_id):
        url = f"/admin/users/{user_id}/{action}"

        guest = client.patch(url)

        assert guest.status_code == 401
        assert guest.headers["WWW-Authenticate"] == "Bearer"

        response = client.patch(
            url,
            headers=headers
        )

        assert response.status_code == 403

    db_session.refresh(target)

    assert target.is_admin is initial_role


# Несуществующий пользователь

@pytest.mark.parametrize("action", ["promote", "demote"])
def test_role_missing_user(
    client,
    action,
    role_admin
):
    admin_id, headers = role_admin

    url = f"/admin/users/{admin_id + 1}/{action}"

    response = client.patch(
        url,
        headers=headers
    )

    assert response.status_code == 404


# Заблокированный администратор не может управлять ролями

@pytest.mark.parametrize("action", ["promote", "demote"])
def test_blocked_admin_cannot_change_roles(
    client,
    action,
    role_admin,
    test_user,
    db_session
):
    admin_id, headers = role_admin

    admin = db_session.get(UserORM, admin_id)
    admin.is_active = False

    target = db_session.get(UserORM, test_user["id"])

    initial_role = action == "demote"
    target.is_admin = initial_role

    db_session.commit()

    url = f"/admin/users/{target.id}/{action}"

    response = client.patch(
        url,
        headers=headers
    )

    assert response.status_code == 403

    db_session.refresh(target)

    assert target.is_admin is initial_role


# Администратор не может снять права с самого себя

def test_admin_cannot_demote_self(
    client,
    role_admin,
    db_session
):
    admin_id, headers = role_admin

    url = f"/admin/users/{admin_id}/demote"

    response = client.patch(
        url,
        headers=headers
    )

    assert response.status_code == 403

    db_session.expire_all()

    assert db_session.get(UserORM, admin_id).is_admin is True


# Управление ролями заблокированного пользователя

@pytest.mark.parametrize(
    "action, initial_role, expected_status",
    [
        ("promote", False, 403),
        ("demote", True, 200),
    ],
)
def test_role_of_blocked_user(
    client,
    role_admin,
    test_user,
    db_session,
    action,
    initial_role,
    expected_status
):
    admin_id, headers = role_admin

    target = db_session.get(UserORM, test_user["id"])

    target.is_active = False
    target.is_admin = initial_role

    db_session.commit()

    url = f"/admin/users/{target.id}/{action}"

    response = client.patch(
        url,
        headers=headers
    )

    assert response.status_code == expected_status, response.text

    db_session.refresh(target)

    assert target.is_active is False
    assert target.is_admin is False
    assert db_session.get(UserORM, admin_id).is_admin is True


# Назначение и снятие прав без повторной авторизации

def test_role_change_with_existing_token(
    client,
    role_admin,
    test_user,
    auth_headers,
    db_session
):
    admin_id, admin_headers = role_admin
    target_id = test_user["id"]

    base = f"/admin/users/{target_id}"

    # Обычный игрок не может назначить себя администратором

    response = client.patch(
        f"{base}/promote",
        headers=auth_headers
    )

    assert response.status_code == 403

    for action, new_role in [("promote", True), ("demote", False)]:

        # Проверка повторного назначения и снятия прав

        for _ in range(2):
            response = client.patch(
                f"{base}/{action}",
                headers=admin_headers
            )

            assert response.status_code == 200, response.text

            assert response.json() == {
                **test_user,
                "is_admin": new_role
            }

        db_session.expire_all()

        assert db_session.get(UserORM, target_id).is_admin is new_role
        assert db_session.get(UserORM, admin_id).is_admin is True

        # Проверка прав со старым JWT

        profile = client.get(
            "/users/me",
            headers=auth_headers
        )

        assert profile.status_code == 200
        assert profile.json()["is_admin"] is new_role

        own_promotion = client.patch(
            f"{base}/promote",
            headers=auth_headers
        )

        assert own_promotion.status_code == (
            200 if new_role else 403
        )