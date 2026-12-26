"""Enforce one library entry per user and game.

Resolve duplicate pairs before upgrading. Entries may have different ratings,
play times or statuses, so this migration never discards or merges them.

Revision ID: bb4007b860b0
Revises: fd91baf4ba1f
Create Date: 2026-12-26 22:31:16.352942

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "bb4007b860b0"
down_revision: Union[str, None] = "fd91baf4ba1f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("user_games") as batch_op:
        batch_op.create_unique_constraint(
            "uq_user_games_user_game", ["user_id", "game_id"]
        )


def downgrade() -> None:
    with op.batch_alter_table("user_games") as batch_op:
        batch_op.drop_constraint("uq_user_games_user_game", type_="unique")
