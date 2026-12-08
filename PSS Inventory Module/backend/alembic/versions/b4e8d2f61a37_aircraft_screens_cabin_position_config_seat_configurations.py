"""aircraft screens: cabin position, aircraft status/constraints/SSR stock, seat configurations

Revision ID: b4e8d2f61a37
Revises: d0300b969451
Create Date: 2026-10-27 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.db  # custom column types (UTCDateTime)


# revision identifiers, used by Alembic.
revision: str = 'b4e8d2f61a37'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table('aircraft_cabins', schema=None) as batch_op:
        batch_op.add_column(sa.Column('position', sa.Integer(), nullable=True))

    with op.batch_alter_table('aircraft', schema=None) as batch_op:
        batch_op.add_column(sa.Column('ops_status', sa.String(length=12), nullable=False, server_default='available'))
        batch_op.add_column(sa.Column('restrictions', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('ssr_stock', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('ssr_replace', sa.Boolean(), nullable=False, server_default=sa.false()))
        batch_op.add_column(sa.Column('status_schedule', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('status_processed', sa.JSON(), nullable=False, server_default='[]'))

    seat_configurations = op.create_table(
        'seat_configurations',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('aircraft_type', sa.String(length=80), nullable=False),
        sa.Column('seat_map', sa.String(length=80), nullable=False),
        sa.Column('registration', sa.String(length=12), nullable=False),
        sa.Column('row13_available', sa.Boolean(), nullable=False),
        sa.Column('status', sa.String(length=10), nullable=False),
        sa.Column('jump_seats', sa.Integer(), nullable=True),
        sa.Column('config', sa.JSON(none_as_null=True), nullable=True),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('updated_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('updated_by', sa.String(length=80), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    # Data: existing rows keep working (inactive aircraft are "Not available"), cabins get the prototype's positions,
    # and Seat Mapping starts with the prototype's list of aircraft and activity histories.
    from app.seed import aircraft_extra

    conn = op.get_bind()
    conn.execute(sa.text("UPDATE aircraft SET ops_status = 'unavailable' WHERE status = 'inactive'"))
    for code, pos in (("F", 1), ("J", 2), ("W", 3), ("Y", 4)):
        conn.execute(sa.text("UPDATE aircraft_cabins SET position = :p WHERE code = :c AND position IS NULL"), {"p": pos, "c": code})
    op.bulk_insert(seat_configurations, aircraft_extra.seat_config_rows())

    logs = sa.table(
        'activity_logs',
        sa.column('entity_type', sa.String), sa.column('entity_id', sa.String), sa.column('entity_label', sa.String), sa.column('action', sa.String),
        sa.column('details', sa.String), sa.column('user', sa.String), sa.column('timestamp', app.db.UTCDateTime()),
    )
    have = {r[0] for r in conn.execute(sa.text("SELECT DISTINCT entity_type FROM activity_logs"))}
    # Cabin history of the prototype replaces the generated one only when nothing else was logged for cabins yet.
    fresh = [r for r in aircraft_extra.log_rows() if r['entity_type'] not in have]
    if fresh:
        op.bulk_insert(logs, fresh)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('seat_configurations')
    with op.batch_alter_table('aircraft', schema=None) as batch_op:
        batch_op.drop_column('status_processed')
        batch_op.drop_column('status_schedule')
        batch_op.drop_column('ssr_replace')
        batch_op.drop_column('ssr_stock')
        batch_op.drop_column('restrictions')
        batch_op.drop_column('ops_status')
    with op.batch_alter_table('aircraft_cabins', schema=None) as batch_op:
        batch_op.drop_column('position')
