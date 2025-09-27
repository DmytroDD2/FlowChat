"""add_cascade_delete_to_user_foreign_keys

Revision ID: f749fb8e5d42
Revises: 43fe91f932e4
Create Date: 2025-09-25 15:41:02.519667

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f749fb8e5d42'
down_revision = '43fe91f932e4'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Drop existing foreign key constraints
    op.drop_constraint('messages_sender_id_fkey', 'messages', type_='foreignkey')
    op.drop_constraint('messages_receiver_id_fkey', 'messages', type_='foreignkey')
    op.drop_constraint('files_uploaded_by_fkey', 'files', type_='foreignkey')
    
    # Add new foreign key constraints with CASCADE DELETE
    op.create_foreign_key(
        'messages_sender_id_fkey',
        'messages', 'users',
        ['sender_id'], ['id'],
        ondelete='CASCADE'
    )
    op.create_foreign_key(
        'messages_receiver_id_fkey',
        'messages', 'users',
        ['receiver_id'], ['id'],
        ondelete='CASCADE'
    )
    op.create_foreign_key(
        'files_uploaded_by_fkey',
        'files', 'users',
        ['uploaded_by'], ['id'],
        ondelete='CASCADE'
    )


def downgrade() -> None:
    # Drop cascade foreign key constraints
    op.drop_constraint('messages_sender_id_fkey', 'messages', type_='foreignkey')
    op.drop_constraint('messages_receiver_id_fkey', 'messages', type_='foreignkey')
    op.drop_constraint('files_uploaded_by_fkey', 'files', type_='foreignkey')
    
    # Add back original foreign key constraints without CASCADE
    op.create_foreign_key(
        'messages_sender_id_fkey',
        'messages', 'users',
        ['sender_id'], ['id']
    )
    op.create_foreign_key(
        'messages_receiver_id_fkey',
        'messages', 'users',
        ['receiver_id'], ['id']
    )
    op.create_foreign_key(
        'files_uploaded_by_fkey',
        'files', 'users',
        ['uploaded_by'], ['id']
    )
