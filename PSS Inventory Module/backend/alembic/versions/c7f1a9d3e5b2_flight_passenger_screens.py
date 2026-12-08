"""flight list passenger screens: passenger info, PNRGOV log, seat-map state

Revision ID: c7f1a9d3e5b2
Revises: a1c5d7e9f203
Create Date: 2026-11-18 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.db  # custom column types (UTCDateTime)


# revision identifiers, used by Alembic.
revision: str = 'c7f1a9d3e5b2'
down_revision: Union[str, Sequence[str], None] = 'a1c5d7e9f203'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('flight_passenger_info',
        sa.Column('passenger_id', sa.Integer(), nullable=False),
        sa.Column('pnr', sa.String(length=6), nullable=False),
        sa.Column('name', sa.String(length=60), nullable=False, server_default=''),
        sa.Column('title', sa.String(length=6), nullable=False, server_default=''),
        sa.Column('gender', sa.String(length=1), nullable=False, server_default='M'),
        sa.Column('dob', sa.Date(), nullable=True),
        sa.Column('passport', sa.String(length=20), nullable=False, server_default=''),
        sa.Column('weight_kg', sa.Integer(), nullable=False, server_default='75'),
        sa.Column('fare_class', sa.String(length=12), nullable=False, server_default=''),
        sa.Column('web_class', sa.String(length=20), nullable=False, server_default=''),
        sa.Column('baggage_allowance', sa.String(length=10), nullable=False, server_default='30Kg'),
        sa.Column('issuing_agency', sa.String(length=80), nullable=False, server_default=''),
        sa.Column('direction', sa.String(length=8), nullable=False, server_default='Outbound'),
        sa.Column('ssr_code', sa.String(length=4), nullable=False, server_default=''),
        sa.Column('contact', sa.String(length=80), nullable=False, server_default=''),
        sa.Column('gds_locator', sa.String(length=6), nullable=False, server_default=''),
        sa.Column('flag', sa.String(length=10), nullable=False, server_default=''),
        sa.Column('ptag', sa.String(length=12), nullable=False, server_default=''),
        sa.Column('connection_text', sa.String(length=80), nullable=False, server_default=''),
        sa.Column('invalid_connection', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.ForeignKeyConstraint(['passenger_id'], ['passengers.id']),
        sa.PrimaryKeyConstraint('passenger_id'),
    )
    op.create_table('pnrgov_messages',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('flight_code', sa.String(length=20), nullable=False),
        sa.Column('leg_index', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('item_id', sa.String(length=60), nullable=False),
        sa.Column('message_type', sa.String(length=40), nullable=False),
        sa.Column('country_code', sa.String(length=2), nullable=False),
        sa.Column('country', sa.String(length=40), nullable=False),
        sa.Column('origin', sa.String(length=3), nullable=False),
        sa.Column('destination', sa.String(length=3), nullable=False),
        sa.Column('departs_local', sa.String(length=20), nullable=False),
        sa.Column('status', sa.String(length=10), nullable=False),
        sa.Column('error', sa.Text(), nullable=True),
        sa.Column('raw', sa.Text(), nullable=False),
        sa.Column('segment_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('record_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('passenger_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('created_by', sa.String(length=80), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_pnrgov_flight', 'pnrgov_messages', ['flight_code'])
    op.create_table('flight_seat_states',
        sa.Column('flight_code', sa.String(length=20), nullable=False),
        sa.Column('leg_index', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('data', sa.JSON(), nullable=False),
        sa.Column('updated_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('updated_by', sa.String(length=80), nullable=False),
        sa.PrimaryKeyConstraint('flight_code', 'leg_index'),
    )


def downgrade() -> None:
    op.drop_table('flight_seat_states')
    op.drop_index('ix_pnrgov_flight', table_name='pnrgov_messages')
    op.drop_table('pnrgov_messages')
    op.drop_table('flight_passenger_info')
