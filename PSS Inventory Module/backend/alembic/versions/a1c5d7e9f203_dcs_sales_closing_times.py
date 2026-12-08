"""dcs airports: sales closing time per channel; metro city catalogue aligned with the prototype

Revision ID: a1c5d7e9f203
Revises: d0300b969451
Create Date: 2026-11-18 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.db  # custom column types (UTCDateTime)


# revision identifiers, used by Alembic.
revision: str = 'a1c5d7e9f203'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNS = ('sales_closing_bo_min', 'sales_closing_extranet_min', 'sales_closing_web_min', 'sales_closing_gds_min')


def upgrade() -> None:
    with op.batch_alter_table('dcs_airports', schema=None) as batch_op:
        for name in COLUMNS:
            batch_op.add_column(sa.Column(name, sa.Integer(), server_default='2', nullable=False))
    _align_metro_cities()


# The metropolitan cities of the prototype's catalogue that the first seed lacked (added only when absent and not clashing).
NEW_METROS = [
    ('BER', 'Berlin', 'Germany', 'Europe', ['BER', 'SXF']),
    ('MAD', 'Madrid', 'Spain', 'Europe', ['MAD']),
    ('BCN', 'Barcelona', 'Spain', 'Europe', ['BCN']),
    ('AMS', 'Amsterdam', 'Netherlands', 'Europe', ['AMS']),
    ('SYD', 'Sydney', 'Australia', 'Oceania', ['SYD']),
    ('MEX', 'Mexico City', 'Mexico', 'Americas', ['MEX']),
    ('BOM', 'Mumbai', 'India', 'Asia', ['BOM']),
    ('JNB', 'Johannesburg', 'South Africa', 'Africa', ['JNB']),
    ('CAI', 'Cairo', 'Egypt', 'Africa', ['CAI']),
    ('CPT', 'Cape Town', 'South Africa', 'Africa', ['CPT']),
    ('MEL', 'Melbourne', 'Australia', 'Oceania', ['MEL']),
]


def _align_metro_cities() -> None:
    """Bring the seeded metro cities in line with the prototype (never overwrites rows an admin has changed)."""
    import json
    from datetime import datetime, timezone

    bind = op.get_bind()
    metro = sa.table('metro_cities', sa.column('id', sa.Integer), sa.column('code', sa.String), sa.column('name', sa.String), sa.column('country', sa.String),
                     sa.column('continent', sa.String), sa.column('airports', sa.JSON), sa.column('created_at', app.db.UTCDateTime()), sa.column('updated_at', app.db.UTCDateTime()),
                     sa.column('updated_by', sa.String))
    rows = {r.code: r for r in bind.execute(sa.select(metro)).all()}
    taken = {a for r in rows.values() for a in (r.airports if isinstance(r.airports, list) else json.loads(r.airports or '[]'))}

    def members(r):
        return r.airports if isinstance(r.airports, list) else json.loads(r.airports or '[]')

    # Beijing: the prototype's code is PEK.
    bjs = rows.get('BJS')
    if bjs is not None and 'PEK' not in rows and members(bjs) == ['PEK', 'PKX']:
        bind.execute(metro.update().where(metro.c.id == bjs.id).values(code='PEK'))
    tyo = rows.get('TYO')
    if tyo is not None and members(tyo) == ['NRT', 'HND'] and 'OKO' not in taken:
        bind.execute(metro.update().where(metro.c.id == tyo.id).values(airports=['NRT', 'HND', 'OKO']))
        taken.add('OKO')
    ist = rows.get('IST')
    if ist is not None and ist.continent == 'Europe':
        bind.execute(metro.update().where(metro.c.id == ist.id).values(continent='Asia', country='Turkey' if ist.country == 'Türkiye' else ist.country))
    now = datetime.now(timezone.utc)
    for code, name, country, continent, airports in NEW_METROS:
        if code in rows or taken.intersection(airports):
            continue
        bind.execute(metro.insert().values(code=code, name=name, country=country, continent=continent, airports=airports, created_at=now, updated_at=now, updated_by='Admin'))
        taken.update(airports)


def downgrade() -> None:
    with op.batch_alter_table('dcs_airports', schema=None) as batch_op:
        for name in COLUMNS:
            batch_op.drop_column(name)
