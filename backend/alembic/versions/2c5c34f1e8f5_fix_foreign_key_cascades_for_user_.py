"""fix_foreign_key_cascades_for_user_deletion

Revision ID: 2c5c34f1e8f5
Revises: 60bad9d1bac3
Create Date: 2025-09-25 15:13:47.730214

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '2c5c34f1e8f5'
down_revision = '60bad9d1bac3'
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
