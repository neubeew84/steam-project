"""add hashed password to users

Revision ID: 67aef7c6cff5
Revises: 82de96b46f91
Create Date: 2026-12-20 22:03:44.448292

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '67aef7c6cff5'
down_revision: Union[str, None] = '82de96b46f91'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("hashed_password", sa.String(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("users", "hashed_password")