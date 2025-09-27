"""Add message edit history table

Revision ID: 0002
Revises: 0001
Create Date: 2024-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add message edit history table."""
    # Create message_edit_history table
    op.create_table('message_edit_history',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('message_id', sa.Integer(), nullable=False),
        sa.Column('previous_content', sa.Text(), nullable=False),
        sa.Column('new_content', sa.Text(), nullable=False),
        sa.Column('edited_at', sa.DateTime(), nullable=False),
        sa.Column('edit_reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['message_id'], ['messages.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes for performance
    op.create_index('ix_message_edit_history_message_id', 'message_edit_history', ['message_id'])
    op.create_index('ix_message_edit_history_edited_at', 'message_edit_history', ['edited_at'])


def downgrade() -> None:
    """Remove message edit history table."""
    # Drop indexes
    op.drop_index('ix_message_edit_history_edited_at', table_name='message_edit_history')
    op.drop_index('ix_message_edit_history_message_id', table_name='message_edit_history')
    
    # Drop table
    op.drop_table('message_edit_history')
