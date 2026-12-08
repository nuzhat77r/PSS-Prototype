"""ssr groups: usage ranking, UMNIR code

Revision ID: e3a9b6c1d405
Revises: d0300b969451
Create Date: 2026-11-18 10:00:00
"""
import json
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e3a9b6c1d405"
down_revision: Union[str, Sequence[str], None] = "d0300b969451"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

USAGE = {"food": 1180, "general": 1320, "special": 760, "minors": 940, "meals": 1080, "medical": 870, "baggage": 1010, "wheelchair": 1450,
         "dietary": 690, "frequent flyer": 980, "seating": 1150, "infants": 820, "deportees": 210, "animals": 340, "ticketing": 600, "corporate": 280}


def upgrade() -> None:
    with op.batch_alter_table("ssr_groups") as b:
        b.add_column(sa.Column("usage", sa.Integer(), nullable=False, server_default="0"))
    conn = op.get_bind()
    for name, usage in USAGE.items():
        conn.execute(sa.text("UPDATE ssr_groups SET usage = :u WHERE lower(name) = :n AND usage = 0"), {"u": usage, "n": name})
    # The prototype calls the unaccompanied-minor code UMNIR.
    if conn.execute(sa.text("SELECT 1 FROM ssr_codes WHERE code = 'UMNR'")).first():
        conn.execute(sa.text("UPDATE ssr_codes SET code = 'UMNIR' WHERE code = 'UMNR'"))
    for gid, codes in conn.execute(sa.text("SELECT id, codes FROM ssr_groups")).all():
        lst = json.loads(codes) if isinstance(codes, str) else codes
        if "UMNR" in lst:
            conn.execute(sa.text("UPDATE ssr_groups SET codes = :c WHERE id = :i"), {"c": json.dumps(["UMNIR" if c == "UMNR" else c for c in lst]), "i": gid})


def downgrade() -> None:
    with op.batch_alter_table("ssr_groups") as b:
        b.drop_column("usage")
