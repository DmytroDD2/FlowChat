"""fix_file_id_autoincrement

Revision ID: 60bad9d1bac2
Revises: 0003_add_file_model
Create Date: 2025-09-23 14:56:41.450040

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '60bad9d1bac2'
down_revision = '0003_add_file_model'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add auto-increment to files.id column."""
    # For PostgreSQL, we need to create a sequence and set it as default
    op.execute("CREATE SEQUENCE IF NOT EXISTS files_id_seq")
    op.execute("ALTER TABLE files ALTER COLUMN id SET DEFAULT nextval('files_id_seq')")
    op.execute("ALTER SEQUENCE files_id_seq OWNED BY files.id")


def downgrade() -> None:
    """Remove auto-increment from files.id column."""
    op.execute("ALTER TABLE files ALTER COLUMN id DROP DEFAULT")
    op.execute("DROP SEQUENCE IF EXISTS files_id_seq")
