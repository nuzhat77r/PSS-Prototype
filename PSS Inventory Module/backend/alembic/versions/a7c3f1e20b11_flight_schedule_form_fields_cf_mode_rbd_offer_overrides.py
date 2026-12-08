"""flight schedule form fields, connecting flight mode, per-flight RBD offer overrides

Revision ID: a7c3f1e20b11
Revises: a1c5d7e9f203
Create Date: 2026-11-18 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a7c3f1e20b11'
down_revision: Union[str, Sequence[str], None] = 'a1c5d7e9f203'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

CODESHARE = ['', 'marketing_block', '', 'operating_free', 'marketing_free', '', 'operating_block', 'wet_lease']
SSIM = ['accepted', 'pending', 'missing', 'rejected']
PARTNERS = ['UL', 'EK', 'AI', 'SQ']
CHIPS = ['back', 'front', 'extranet', 'passenger', 'pnr']


def upgrade() -> None:
    with op.batch_alter_table('flight_schedules') as b:
        b.add_column(sa.Column('codeshare_type', sa.String(length=20), nullable=False, server_default=''))
        b.add_column(sa.Column('ssim_status', sa.String(length=10), nullable=False, server_default='missing'))
        b.add_column(sa.Column('partner_flight', sa.String(length=12), nullable=False, server_default=''))
        b.add_column(sa.Column('display_comment_on', sa.JSON(), nullable=False, server_default='[]'))
        b.add_column(sa.Column('passenger_config', sa.JSON(), nullable=False, server_default='[]'))
        b.add_column(sa.Column('ancillary_config', sa.JSON(), nullable=False, server_default='[]'))
        b.add_column(sa.Column('connection_time_max', sa.JSON(), nullable=False, server_default='{}'))
        b.add_column(sa.Column('leg_offer_templates', sa.JSON(), nullable=False, server_default='[]'))
    with op.batch_alter_table('connecting_flights') as b:
        b.add_column(sa.Column('mode', sa.String(length=8), nullable=False, server_default='manual'))
    with op.batch_alter_table('dated_flights') as b:
        b.add_column(sa.Column('rbd_offer_overrides', sa.JSON(), nullable=True))

    # Sample values for the existing schedules / connections, as the prototype fills them in (cycled by position).
    conn = op.get_bind()
    sched = sa.table('flight_schedules', sa.column('id', sa.Integer), sa.column('codeshare_type', sa.String), sa.column('ssim_status', sa.String),
                     sa.column('partner_flight', sa.String), sa.column('display_comment_on', sa.JSON))
    for i, (sid,) in enumerate(conn.execute(sa.text('select id from flight_schedules order by id')).fetchall()):
        cs = CODESHARE[i % len(CODESHARE)]
        conn.execute(sched.update().where(sched.c.id == sid).values(
            codeshare_type=cs, ssim_status=SSIM[i % len(SSIM)], partner_flight=(f'{PARTNERS[i % len(PARTNERS)]} {200 + i * 7}' if cs else ''),
            display_comment_on=CHIPS[: (i % 5) + 1]))
    cf = sa.table('connecting_flights', sa.column('id', sa.Integer), sa.column('mode', sa.String))
    for (cid,) in conn.execute(sa.text('select id from connecting_flights order by id')).fetchall():
        conn.execute(cf.update().where(cf.c.id == cid).values(mode='auto' if cid % 3 == 0 else 'manual'))


def downgrade() -> None:
    with op.batch_alter_table('dated_flights') as b:
        b.drop_column('rbd_offer_overrides')
    with op.batch_alter_table('connecting_flights') as b:
        b.drop_column('mode')
    with op.batch_alter_table('flight_schedules') as b:
        for c in ('leg_offer_templates', 'connection_time_max', 'ancillary_config', 'passenger_config', 'display_comment_on', 'partner_flight', 'ssim_status', 'codeshare_type'):
            b.drop_column(c)
