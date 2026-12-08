"""flight list edit: per-date web check-in, display comment and GDS comments

Revision ID: f1d2a8c4b7e3
Revises: d0300b969451
Create Date: 2026-11-18 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'f1d2a8c4b7e3'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('dated_flights') as b:
        b.add_column(sa.Column('web_checkin', sa.Boolean(), nullable=True))
        b.add_column(sa.Column('display_comment_on', sa.JSON(), nullable=True))
        b.add_column(sa.Column('gds_publication_comment', sa.String(length=250), nullable=True))
        b.add_column(sa.Column('gds_booking_comment', sa.String(length=250), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('dated_flights') as b:
        b.drop_column('gds_booking_comment')
        b.drop_column('gds_publication_comment')
        b.drop_column('display_comment_on')
        b.drop_column('web_checkin')
