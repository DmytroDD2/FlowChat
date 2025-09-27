"""Add file model

Revision ID: 0003_add_file_model
Revises: 0002_add_message_edit_history_table
Create Date: 2024-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '0003_add_file_model'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add file model table."""
    # Create file_type enum
    file_type_enum = postgresql.ENUM(
        'image', 'video', 'audio', 'document', 'archive', 'other',
        name='filetype',
        create_type=False
    )
    file_type_enum.create(op.get_bind())
    
    # Create file_status enum
    file_status_enum = postgresql.ENUM(
        'uploading', 'processing', 'ready', 'failed', 'deleted',
        name='filestatus',
        create_type=False
    )
    file_status_enum.create(op.get_bind())
    
    # Create files table
    op.create_table('files',
        sa.Column('uuid', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('original_name', sa.String(255), nullable=False),
        sa.Column('file_name', sa.String(255), nullable=False),
        sa.Column('file_path', sa.String(500), nullable=False),
        sa.Column('file_size', sa.Integer(), nullable=False),
        sa.Column('mime_type', sa.String(100), nullable=False),
        sa.Column('file_type', sa.Enum('image', 'video', 'audio', 'document', 'archive', 'other', name='filetype'), nullable=False),
        sa.Column('status', sa.Enum('uploading', 'processing', 'ready', 'failed', 'deleted', name='filestatus'), nullable=False, default='uploading'),
        sa.Column('is_processed', sa.Boolean(), nullable=False, default=False),
        sa.Column('processing_error', sa.Text(), nullable=True),
        sa.Column('is_virus_scanned', sa.Boolean(), nullable=False, default=False),
        sa.Column('is_safe', sa.Boolean(), nullable=False, default=True),
        sa.Column('virus_scan_result', sa.Text(), nullable=True),
        sa.Column('folder_path', sa.String(500), nullable=True),
        sa.Column('thumbnail_path', sa.String(500), nullable=True),
        sa.Column('is_public', sa.Boolean(), nullable=False, default=False),
        sa.Column('access_token', sa.String(100), nullable=True),
        sa.Column('uploaded_at', sa.DateTime(), nullable=False, default=sa.func.now()),
        sa.Column('processed_at', sa.DateTime(), nullable=True),
        sa.Column('last_accessed_at', sa.DateTime(), nullable=True),
        sa.Column('expires_at', sa.DateTime(), nullable=True),
        sa.Column('uploaded_by', sa.Integer(), nullable=False),
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False, default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, default=sa.func.now()),
        sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('uuid'),
        sa.UniqueConstraint('uuid')
    )
    
    # Create indexes
    op.create_index('ix_files_uploaded_by', 'files', ['uploaded_by'])
    op.create_index('ix_files_file_type', 'files', ['file_type'])
    op.create_index('ix_files_status', 'files', ['status'])
    op.create_index('ix_files_uploaded_at', 'files', ['uploaded_at'])
    op.create_index('ix_files_is_public', 'files', ['is_public'])
    op.create_index('ix_files_expires_at', 'files', ['expires_at'])


def downgrade() -> None:
    """Remove file model table."""
    # Drop indexes
    op.drop_index('ix_files_expires_at', table_name='files')
    op.drop_index('ix_files_is_public', table_name='files')
    op.drop_index('ix_files_uploaded_at', table_name='files')
    op.drop_index('ix_files_status', table_name='files')
    op.drop_index('ix_files_file_type', table_name='files')
    op.drop_index('ix_files_uploaded_by', table_name='files')
    
    # Drop files table
    op.drop_table('files')
    
    # Drop enums
    op.execute('DROP TYPE IF EXISTS filestatus')
    op.execute('DROP TYPE IF EXISTS filetype')
