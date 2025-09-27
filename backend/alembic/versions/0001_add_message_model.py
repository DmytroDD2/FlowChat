"""Add message model

Revision ID: 0001
Revises: 
Create Date: 2024-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add message model."""
    # Create message_type enum
    message_type_enum = postgresql.ENUM(
        'text', 'image', 'file', 'video', 'audio',
        name='messagetype',
        create_type=False
    )
    message_type_enum.create(op.get_bind())
    
    # Create message_status enum
    message_status_enum = postgresql.ENUM(
        'sent', 'delivered', 'read', 'failed',
        name='messagestatus',
        create_type=False
    )
    message_status_enum.create(op.get_bind())
    
    # Create messages table
    op.create_table('messages',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('message_type', message_type_enum, nullable=False),
        sa.Column('file_url', sa.String(length=500), nullable=True),
        sa.Column('file_name', sa.String(length=255), nullable=True),
        sa.Column('file_size', sa.Integer(), nullable=True),
        sa.Column('mime_type', sa.String(length=100), nullable=True),
        sa.Column('status', message_status_enum, nullable=False),
        sa.Column('is_edited', sa.Boolean(), nullable=False),
        sa.Column('edited_at', sa.DateTime(), nullable=True),
        sa.Column('is_deleted', sa.Boolean(), nullable=False),
        sa.Column('deleted_at', sa.DateTime(), nullable=True),
        sa.Column('sent_at', sa.DateTime(), nullable=False),
        sa.Column('delivered_at', sa.DateTime(), nullable=True),
        sa.Column('read_at', sa.DateTime(), nullable=True),
        sa.Column('sender_id', sa.Integer(), nullable=False),
        sa.Column('receiver_id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['receiver_id'], ['users.id'], ),
        sa.ForeignKeyConstraint(['sender_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes for performance
    op.create_index('ix_messages_sender_id', 'messages', ['sender_id'])
    op.create_index('ix_messages_receiver_id', 'messages', ['receiver_id'])
    op.create_index('ix_messages_sent_at', 'messages', ['sent_at'])
    op.create_index('ix_messages_status', 'messages', ['status'])
    op.create_index('ix_messages_is_deleted', 'messages', ['is_deleted'])
    
    # Create composite index for message queries
    op.create_index('ix_messages_sender_receiver_sent', 'messages', 
                   ['sender_id', 'receiver_id', 'sent_at'])
    op.create_index('ix_messages_receiver_sender_sent', 'messages', 
                   ['receiver_id', 'sender_id', 'sent_at'])


def downgrade() -> None:
    """Remove message model."""
    # Drop indexes
    op.drop_index('ix_messages_receiver_sender_sent', table_name='messages')
    op.drop_index('ix_messages_sender_receiver_sent', table_name='messages')
    op.drop_index('ix_messages_is_deleted', table_name='messages')
    op.drop_index('ix_messages_status', table_name='messages')
    op.drop_index('ix_messages_sent_at', table_name='messages')
    op.drop_index('ix_messages_receiver_id', table_name='messages')
    op.drop_index('ix_messages_sender_id', table_name='messages')
    
    # Drop table
    op.drop_table('messages')
    
    # Drop enums
    op.execute('DROP TYPE messagestatus')
    op.execute('DROP TYPE messagetype')


