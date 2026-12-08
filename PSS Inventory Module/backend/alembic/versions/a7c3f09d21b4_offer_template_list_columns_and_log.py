"""offer template period, load factor, usage and restrictions log

Revision ID: a7c3f09d21b4
Revises: d0300b969451
Create Date: 2026-11-18 10:00:00.000000

"""
import json
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.offers.sample_data import sample_load_factor, sample_log, sample_period, sample_used

# revision identifiers, used by Alembic.
revision: str = 'a7c3f09d21b4'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


#: The seeded templates' old category -> the prototype's category (only rows still holding the old seed value are changed).
CATEGORY_UPDATES = {
    "BS217 / 218 S2 AJD": ("Boeing 737-800", "Eid Flight"), "BS307 DAC-SIN": ("Aircraft", "DHC-8 Q400"), "BS308 SIN-DAC": ("Boeing 737-800", "BOEING-738"),
    "CGP 2024": ("ATR72-600", "Seasonal"), "BS334 DOH-CGP/DAC": ("DOH-CGP/DAC", "DOH-DAC/CGP"), "MLE BS337": ("Boeing 737-800", "Summer Holiday"),
    "MLE-DAC BS338": ("Boeing 737-800", ""), "BS-333 Domestic CGP": ("Boeing 737-800", "BOEING-737"), "S2AJE AJF BS321 INTL DAC-CGP-MCT": ("Boeing 737-800", "Eid Flight"),
    "S2-AJE/AJF BS346": ("SHJ-DAC", "SHJ-DAC"), "S2-AJE/AJF BS201 Dhaka-Kolkata": ("DAC-CCU", "DAC-CCU"), "307 E & F DAC-SIN 2023": ("B 738 ALL ECONOMY", "Seasonal"),
    "MLE BS337 S2-AJE/AJF-ADDITIONAL": ("Boeing 737-800", ""), "AUH DAC/CGP-ALL ECO": ("Boeing 737-800", "Eid Flight"),
}


def upgrade() -> None:
    with op.batch_alter_table('offer_templates') as b:
        b.add_column(sa.Column('period', sa.String(length=60), nullable=False, server_default=''))
        b.add_column(sa.Column('days', sa.String(length=7), nullable=False, server_default='1234567'))
        b.add_column(sa.Column('load_factor_from', sa.Integer(), nullable=True))
        b.add_column(sa.Column('load_factor_to', sa.Integer(), nullable=True))
        b.add_column(sa.Column('used', sa.Boolean(), nullable=False, server_default='0'))
        b.add_column(sa.Column('restriction_log', sa.JSON(), nullable=False, server_default='[]'))

    conn = op.get_bind()
    t = sa.table('offer_templates', sa.column('id', sa.Integer), sa.column('name', sa.String), sa.column('category', sa.String), sa.column('restrictions', sa.JSON),
                 sa.column('period', sa.String), sa.column('days', sa.String), sa.column('load_factor_from', sa.Integer), sa.column('load_factor_to', sa.Integer),
                 sa.column('used', sa.Boolean), sa.column('restriction_log', sa.JSON))
    for row in conn.execute(sa.select(t.c.id, t.c.name, t.c.category, t.c.restrictions)).all():
        period, days = sample_period(row.id)
        low, high = sample_load_factor(row.id)
        restrictions = row.restrictions if isinstance(row.restrictions, dict) else json.loads(row.restrictions or '{}')
        for item in restrictions.get('codeshareTypes', []):
            if item.get('type') == 'Wet lease':
                item['type'] = 'Wet Lease'
        old_new = CATEGORY_UPDATES.get(row.name)
        category = old_new[1] if old_new and row.category == old_new[0] else row.category
        conn.execute(t.update().where(t.c.id == row.id).values(category=category,
            period=period, days=days, load_factor_from=low, load_factor_to=high, used=sample_used(row.id),
            restriction_log=sample_log(row.id, row.name), restrictions=restrictions))


def downgrade() -> None:
    with op.batch_alter_table('offer_templates') as b:
        b.drop_column('restriction_log')
        b.drop_column('used')
        b.drop_column('load_factor_to')
        b.drop_column('load_factor_from')
        b.drop_column('days')
        b.drop_column('period')
