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


def upgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.alter_column(
            "username",
            existing_type=sa.String(),
            type_=sa.String(length=20),
            existing_nullable=False,
        )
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

    # Login verifies the hash before checking is_active. Discard the random
    # password and keep legacy accounts disabled until credentials are issued.
    disabled_hash = PasswordHash.recommended().hash(secrets.token_urlsafe(128))
    op.execute(
        sa.text("""
            UPDATE users
            SET email = 'legacy-' || id || '@example.com',
                hashed_password = :disabled_hash,
                is_active = false
        """).bindparams(disabled_hash=disabled_hash)
    )

    with op.batch_alter_table("users", schema=None) as batch_op:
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
