"""merge updated port heads

Revision ID: 0b86c612399e
Revises: a7c1e5d94b20, a7c3e91b5d24, a7c3f09d21b4, a7c3f1e20b11, b4e8d2f61a37, b5d2e8f01a37, e3a9b6c1d405, f1a2c3d4e5b6, f1d2a8c4b7e3
Create Date: 2026-11-18 13:05:56.520090

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.db  # custom column types (UTCDateTime)


# revision identifiers, used by Alembic.
revision: str = '0b86c612399e'
down_revision: Union[str, Sequence[str], None] = ('a7c1e5d94b20', 'a7c3e91b5d24', 'a7c3f09d21b4', 'a7c3f1e20b11', 'b4e8d2f61a37', 'b5d2e8f01a37', 'e3a9b6c1d405', 'f1a2c3d4e5b6', 'f1d2a8c4b7e3')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
