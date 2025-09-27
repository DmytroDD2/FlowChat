"""Add message_id and file_description to files table for message attachments

Revision ID: 880b1417175f
Revises: c881e74e0152
Create Date: 2025-09-26 17:49:35.496470

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '880b1417175f'
down_revision = 'c881e74e0152'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add message_id and file_description columns to files table."""
    # Add message_id column to files table
    op.add_column('files', sa.Column('message_id', sa.Integer(), nullable=True))
    
    # Add file_description column to files table
    op.add_column('files', sa.Column('file_description', sa.Text(), nullable=True))
    
    # Add foreign key constraint for message_id
    op.create_foreign_key(
        'fk_files_message_id',
        'files', 'messages',
        ['message_id'], ['id'],
        ondelete='CASCADE'
    )
    
    # Add index for better performance
    op.create_index('ix_files_message_id', 'files', ['message_id'])


def downgrade() -> None:
    """Remove message_id and file_description columns from files table."""
    # Drop index
    op.drop_index('ix_files_message_id', table_name='files')
    
    # Drop foreign key constraint
    op.drop_constraint('fk_files_message_id', 'files', type_='foreignkey')
    
    # Drop columns
    op.drop_column('files', 'message_id')
    op.drop_column('files', 'file_description')
