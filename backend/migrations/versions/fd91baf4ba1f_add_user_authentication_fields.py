"""add user authentication fields

Revision ID: fd91baf4ba1f
Revises: 82de96b46f91
Create Date: 2026-12-25 11:45:03.895328

"""

import secrets
from typing import Sequence, Union

from alembic import op
from pwdlib import PasswordHash
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "fd91baf4ba1f"
down_revision: Union[str, None] = "82de96b46f91"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _prepare_usernames() -> None:
    # Reserve valid names first. The lowest ID keeps each duplicate name.
    op.execute("""
        CREATE TEMP TABLE migration_usernames (
            id INTEGER PRIMARY KEY,
            username VARCHAR(20) UNIQUE NOT NULL
        ) ON COMMIT DROP
    """)
    op.execute("""
        INSERT INTO migration_usernames (id, username)
        SELECT min(id), username
        FROM users
        WHERE char_length(username) BETWEEN 2 AND 20
          AND username !~ '[[:space:]]'
        GROUP BY username
    """)
    # A shortened name or a suffixed variant may itself already be taken.
    op.execute("""
        DO $$
        DECLARE
            account record;
            base_name text;
            candidate text;
            suffix text;
            next_number bigint := 2;
        BEGIN
            FOR account IN
                SELECT id, username FROM users u
                WHERE NOT EXISTS (SELECT 1 FROM migration_usernames m WHERE m.id = u.id)
                ORDER BY id
            LOOP
                base_name := regexp_replace(account.username, '[[:space:]]+', '_', 'g');
                IF char_length(base_name) < 2 THEN
                    base_name := 'player_' || account.id;
                END IF;
                candidate := left(base_name, 20);
                LOOP
                    INSERT INTO migration_usernames VALUES (account.id, candidate)
                    ON CONFLICT (username) DO NOTHING;
                    EXIT WHEN FOUND;
                    suffix := '_' || next_number;
                    next_number := next_number + 1;
                    candidate := left(base_name, 20 - char_length(suffix)) || suffix;
                END LOOP;
            END LOOP;
        END $$
    """)


def upgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("email", sa.String(length=320), nullable=True)
        )
        batch_op.add_column(
            sa.Column("hashed_password", sa.Text(), nullable=True)
        )
        batch_op.add_column(
            sa.Column(
                "is_active",
                sa.Boolean(),
                server_default=sa.text("true"),
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column(
                "is_admin",
                sa.Boolean(),
                server_default=sa.text("false"),
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            )
        )

    _prepare_usernames()

    # Login verifies the hash before checking is_active. Discard the random
    # password and keep legacy accounts disabled until credentials are issued.
    disabled_hash = PasswordHash.recommended().hash(secrets.token_urlsafe(128))
    op.execute(
        sa.text("""
            UPDATE users AS u
            SET username = m.username,
                email = 'legacy-' || u.id || '@example.com',
                hashed_password = :disabled_hash,
                is_active = false
            FROM migration_usernames AS m
            WHERE m.id = u.id
        """).bindparams(disabled_hash=disabled_hash)
    )

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.alter_column(
            "username",
            existing_type=sa.String(),
            type_=sa.String(length=20),
            existing_nullable=False,
        )
        batch_op.alter_column("email", existing_type=sa.String(320), nullable=False)
        batch_op.alter_column("hashed_password", existing_type=sa.Text(), nullable=False)
        batch_op.create_unique_constraint("uq_users_username", ["username"])
        batch_op.create_unique_constraint("uq_users_email", ["email"])


def downgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.drop_constraint("uq_users_email", type_="unique")
        batch_op.drop_constraint("uq_users_username", type_="unique")
        batch_op.drop_column("created_at")
        batch_op.drop_column("is_admin")
        batch_op.drop_column("is_active")
        batch_op.drop_column("hashed_password")
        batch_op.drop_column("email")
        batch_op.alter_column(
            "username",
            existing_type=sa.String(length=20),
            type_=sa.String(),
            existing_nullable=False,
        )
