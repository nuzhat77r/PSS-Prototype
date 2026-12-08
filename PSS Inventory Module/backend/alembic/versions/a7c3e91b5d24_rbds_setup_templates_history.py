"""RBDs Setup: time-limit templates, time-limit history, RBD template name / creator

Revision ID: a7c3e91b5d24
Revises: d0300b969451
Create Date: 2026-10-28 09:00:00.000000

"""
import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

import app.db  # custom column types (UTCDateTime)

# revision identifiers, used by Alembic.
revision: str = 'a7c3e91b5d24'
down_revision: Union[str, Sequence[str], None] = 'd0300b969451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DATA = Path(__file__).resolve().parents[2] / "app" / "seed_data"

# Seeded RBD names before RBDs Setup showed them as "<code> - <name>".
OLD_NAMES = {
    "A": "Premium Economy", "B": "Economy Flex", "C": "Business Saver", "D": "Business Saver", "E": "Economy Light", "F": "First Class",
    "G": "Economy Light", "H": "Economy Value", "I": "Economy Light", "J": "Business Flex", "K": "Economy Light", "L": "Economy ID Class",
    "M": "Economy Value", "N": "Economy Saver", "O": "Economy Saver", "P": "Business FFP Class", "Q": "Economy FFP Class", "R": "Economy Value",
    "S": "Economy Light", "T": "Economy Saver", "U": "Economy Value", "V": "Economy Saver", "W": "Premium Economy", "X": "Economy Saver",
    "Y": "Economy Flex", "Z": "Business Saver",
}


def _ts(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(UTC)


def upgrade() -> None:
    with op.batch_alter_table('rbds') as batch:
        batch.add_column(sa.Column('template_name', sa.String(length=60), nullable=True))
        batch.add_column(sa.Column('created_by', sa.String(length=80), nullable=False, server_default=''))
    op.execute("UPDATE rbds SET created_by = updated_by WHERE created_by = ''")

    templates = op.create_table(
        'rbd_templates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=60), nullable=False),
        sa.Column('channels', sa.JSON(), nullable=False),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('updated_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('updated_by', sa.String(length=80), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )
    history = op.create_table(
        'rbd_time_limit_history',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('rbd_code', sa.String(length=1), nullable=True),
        sa.Column('channel', sa.String(length=20), nullable=False),
        sa.Column('from_minutes', sa.Integer(), nullable=False),
        sa.Column('to_minutes', sa.Integer(), nullable=False),
        sa.Column('before_flight_minutes', sa.Integer(), nullable=False),
        sa.Column('after_booking_minutes', sa.Integer(), nullable=False),
        sa.Column('creator', sa.String(length=80), nullable=False),
        sa.Column('created', app.db.UTCDateTime(), nullable=False),
        sa.Column('modifier', sa.String(length=80), nullable=False),
        sa.Column('modified', app.db.UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    # Sample content of the prototype.
    now = datetime.now(UTC)
    op.bulk_insert(templates, [
        dict(name=n, channels={}, created_at=now, updated_at=now, updated_by="Admin User")
        for n in json.loads((DATA / "rbd_templates.json").read_text(encoding="utf-8"))
    ])
    op.bulk_insert(history, [
        dict(rbd_code=None, channel=h["channel"], from_minutes=h["fromMinutes"], to_minutes=h["toMinutes"], before_flight_minutes=h["beforeFlightMinutes"],
             after_booking_minutes=h["afterBookingMinutes"], creator=h["creator"], created=_ts(h["created"]), modifier=h["modifier"], modified=_ts(h["modified"]))
        for h in json.loads((DATA / "rbd_time_limit_history.json").read_text(encoding="utf-8"))
    ])

    # Seeded names now read "<code> - <name>" (only where nobody has renamed the RBD).
    new_names = {r["code"]: r["name"] for r in json.loads((DATA / "rbds.json").read_text(encoding="utf-8"))}
    bind = op.get_bind()
    for code, old in OLD_NAMES.items():
        if code in new_names:
            bind.execute(sa.text("UPDATE rbds SET name = :new WHERE code = :code AND name = :old"), {"new": new_names[code], "code": code, "old": old})


def downgrade() -> None:
    op.drop_table('rbd_time_limit_history')
    op.drop_table('rbd_templates')
    with op.batch_alter_table('rbds') as batch:
        batch.drop_column('created_by')
        batch.drop_column('template_name')
