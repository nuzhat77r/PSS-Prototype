"""ancillary seat price plans (Seat Selection tab of Ancillary Management)

Revision ID: a7c1e5d94b20
Revises: d0300b969451
Create Date: 2026-11-18 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.db  # custom column types (UTCDateTime)


# revision identifiers, used by Alembic.
revision: str = 'a7c1e5d94b20'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if sa.inspect(bind).has_table('ancillary_seat_price_plans'):
        return
    op.create_table('ancillary_seat_price_plans',
    sa.Column('aircraft_key', sa.String(length=20), nullable=False),
    sa.Column('seat_prices', sa.JSON(), nullable=False),
    sa.Column('city_pair_ids', sa.JSON(), nullable=False),
    sa.Column('status', sa.String(length=10), nullable=False, server_default='draft'),
    sa.Column('version', sa.Integer(), nullable=False, server_default='0'),
    sa.Column('saved_at', app.db.UTCDateTime(), nullable=True),
    sa.Column('saved_by', sa.String(length=80), nullable=True),
    sa.Column('published_at', app.db.UTCDateTime(), nullable=True),
    sa.PrimaryKeyConstraint('aircraft_key')
    )


def downgrade() -> None:
    op.drop_table('ancillary_seat_price_plans')
