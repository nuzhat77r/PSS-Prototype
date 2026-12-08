"""flight list: per-date inventory status (AS / CN / CC)

Revision ID: f1a2c3d4e5b6
Revises: d0300b969451
Create Date: 2026-11-18 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'f1a2c3d4e5b6'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('dated_flights') as b:
        b.add_column(sa.Column('inventory_status', sa.String(length=2), nullable=False, server_default='AS'))


def downgrade() -> None:
    with op.batch_alter_table('dated_flights') as b:
        b.drop_column('inventory_status')
