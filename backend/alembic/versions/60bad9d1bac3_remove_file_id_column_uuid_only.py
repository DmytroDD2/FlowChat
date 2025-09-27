"""remove_file_id_column_uuid_only

Revision ID: 60bad9d1bac3
Revises: 60bad9d1bac2
Create Date: 2025-09-23 15:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '60bad9d1bac3'
down_revision = '60bad9d1bac2'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Remove id column from files table, use UUID as primary key only."""
    # Drop the id column since we're using UUID as primary key
    op.drop_column('files', 'id')
    
    # Drop the sequence we created earlier since we don't need it
    op.execute("DROP SEQUENCE IF EXISTS files_id_seq")


def downgrade() -> None:
    """Add back id column for rollback."""
    # Add back the id column
    op.add_column('files', sa.Column('id', sa.Integer(), nullable=False))
    
    # Recreate the sequence
    op.execute("CREATE SEQUENCE files_id_seq")
    op.execute("ALTER TABLE files ALTER COLUMN id SET DEFAULT nextval('files_id_seq')")
    op.execute("ALTER SEQUENCE files_id_seq OWNED BY files.id")
