"""Remove unused file fields

Revision ID: remove_unused_file_fields
Revises: 880b1417175f
Create Date: 2024-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'remove_unused_file_fields'
down_revision = '880b1417175f'
branch_labels = None
depends_on = None


def upgrade():
    """Remove unused file fields."""
    # Remove unused columns from files table
    op.drop_column('files', 'processing_error')
    op.drop_column('files', 'processed_at')
    op.drop_column('files', 'folder_path')


def downgrade():
    """Restore unused file fields."""
    # Add back the columns
    op.add_column('files', sa.Column('processing_error', sa.Text(), nullable=True))
    op.add_column('files', sa.Column('processed_at', sa.DateTime(), nullable=True))
    op.add_column('files', sa.Column('folder_path', sa.String(500), nullable=True))
