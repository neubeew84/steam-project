"""add rawg_id and cover_url

Revision ID: 82de96b46f91
Revises: f345cddb0bed
Create Date: 2026-12-16 12:30:49.063519

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '82de96b46f91'
down_revision: Union[str, None] = 'f345cddb0bed'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('games', schema=None) as batch_op:
        batch_op.add_column(sa.Column('rawg_id', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('cover_url', sa.String(), nullable=True))
        # Match the name PostgreSQL assigned on earlier installations.
        batch_op.create_unique_constraint('games_rawg_id_key', ['rawg_id'])


def downgrade() -> None:
    with op.batch_alter_table('games', schema=None) as batch_op:
        batch_op.drop_constraint('games_rawg_id_key', type_='unique')
        batch_op.drop_column('cover_url')
        batch_op.drop_column('rawg_id')
