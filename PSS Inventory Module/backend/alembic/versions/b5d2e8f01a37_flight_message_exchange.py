"""flight message exchange: GDS queues, partner imports, outbox, OAG files

Revision ID: b5d2e8f01a37
Revises: c7f1a9d3e5b2
Create Date: 2026-11-18 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.db  # custom column types (UTCDateTime)


# revision identifiers, used by Alembic.
revision: str = 'b5d2e8f01a37'
down_revision: Union[str, Sequence[str], None] = 'c7f1a9d3e5b2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'flight_message_seeds',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('flight_code', sa.String(length=24), nullable=False),
        sa.Column('store', sa.String(length=16), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('flight_code', 'store'),
    )
    op.create_table(
        'flight_queue_messages',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('flight_code', sa.String(length=24), nullable=False),
        sa.Column('queue', sa.String(length=8), nullable=False),
        sa.Column('msg_no', sa.Integer(), nullable=False),
        sa.Column('type', sa.String(length=12), nullable=False),
        sa.Column('action', sa.String(length=12), nullable=False),
        sa.Column('scope', sa.String(length=80), nullable=False, server_default=''),
        sa.Column('hdr', sa.String(length=24), nullable=False),
        sa.Column('orig', sa.String(length=40), nullable=False),
        sa.Column('lines', sa.JSON(), nullable=False),
        sa.Column('airline', sa.String(length=3), nullable=False),
        sa.Column('number', sa.String(length=6), nullable=False),
        sa.Column('flight', sa.String(length=10), nullable=False),
        sa.Column('period_start', app.db.UTCDateTime(), nullable=False),
        sa.Column('period_end', app.db.UTCDateTime(), nullable=False),
        sa.Column('partner', sa.String(length=4), nullable=False),
        sa.Column('partner_name', sa.String(length=40), nullable=False),
        sa.Column('transport', sa.String(length=4), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('error', sa.String(length=200), nullable=False, server_default=''),
        sa.Column('priority', sa.String(length=8), nullable=False),
        sa.Column('created_by', sa.String(length=80), nullable=False),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('sent_at', app.db.UTCDateTime(), nullable=True),
        sa.Column('modified_by', sa.String(length=80), nullable=False),
        sa.Column('modified_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('gds_message_id', sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('flight_code', 'queue', 'msg_no'),
    )
    op.create_index('ix_fqm_flight', 'flight_queue_messages', ['flight_code', 'queue'], unique=False)
    op.create_table(
        'flight_import_messages',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('flight_code', sa.String(length=24), nullable=False),
        sa.Column('kind', sa.String(length=6), nullable=False),
        sa.Column('msg_no', sa.Integer(), nullable=False),
        sa.Column('type', sa.String(length=12), nullable=False),
        sa.Column('partner', sa.String(length=4), nullable=False),
        sa.Column('partner_name', sa.String(length=40), nullable=False),
        sa.Column('airline', sa.String(length=3), nullable=False),
        sa.Column('number', sa.String(length=6), nullable=False),
        sa.Column('flight', sa.String(length=10), nullable=False),
        sa.Column('flight_day', app.db.UTCDateTime(), nullable=False),
        sa.Column('hdr', sa.String(length=24), nullable=False),
        sa.Column('text', sa.Text(), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('error', sa.String(length=200), nullable=False, server_default=''),
        sa.Column('priority', sa.String(length=8), nullable=False),
        sa.Column('created_by', sa.String(length=80), nullable=False),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('received_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('modified_by', sa.String(length=80), nullable=False),
        sa.Column('modified_at', app.db.UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('flight_code', 'kind', 'msg_no'),
    )
    op.create_index('ix_fim_flight', 'flight_import_messages', ['flight_code', 'kind'], unique=False)
    op.create_table(
        'flight_outbox_messages',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('flight_code', sa.String(length=24), nullable=False),
        sa.Column('msg_no', sa.Integer(), nullable=False),
        sa.Column('type', sa.String(length=8), nullable=False),
        sa.Column('hdr', sa.Text(), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('airline', sa.String(length=3), nullable=False),
        sa.Column('number', sa.String(length=6), nullable=False),
        sa.Column('flight', sa.String(length=10), nullable=False),
        sa.Column('flight_day', app.db.UTCDateTime(), nullable=False),
        sa.Column('partner', sa.String(length=4), nullable=False),
        sa.Column('partner_name', sa.String(length=40), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('error', sa.String(length=200), nullable=False, server_default=''),
        sa.Column('priority', sa.String(length=8), nullable=False),
        sa.Column('created_by', sa.String(length=80), nullable=False),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('send_at', app.db.UTCDateTime(), nullable=True),
        sa.Column('modified_by', sa.String(length=80), nullable=False),
        sa.Column('modified_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('gds_message_id', sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('flight_code', 'msg_no'),
    )
    op.create_index('ix_fom_flight', 'flight_outbox_messages', ['flight_code'], unique=False)
    op.create_table(
        'oag_files',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('size', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('from_date', sa.String(length=10), nullable=False),
        sa.Column('to_date', sa.String(length=10), nullable=False),
        sa.Column('programs', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('classes', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('created_by', sa.String(length=80), nullable=False, server_default=''),
        sa.PrimaryKeyConstraint('id'),
    )


def downgrade() -> None:
    op.drop_table('oag_files')
    op.drop_index('ix_fom_flight', table_name='flight_outbox_messages')
    op.drop_table('flight_outbox_messages')
    op.drop_index('ix_fim_flight', table_name='flight_import_messages')
    op.drop_table('flight_import_messages')
    op.drop_index('ix_fqm_flight', table_name='flight_queue_messages')
    op.drop_table('flight_queue_messages')
    op.drop_table('flight_message_seeds')
