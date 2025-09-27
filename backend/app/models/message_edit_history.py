"""Message edit history model definition."""

from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, Text
from sqlalchemy.orm import relationship

from app.database.base import Base


class MessageEditHistory(Base):
    """Message edit history model for tracking message edits."""

    __tablename__ = "message_edit_history"

    # Message reference
    message_id = Column(Integer, ForeignKey("messages.id"), nullable=False)
    
    # Edit content
    previous_content = Column(Text, nullable=False)
    new_content = Column(Text, nullable=False)
    
    # Edit metadata
    edited_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    edit_reason = Column(Text, nullable=True)  # Optional reason for edit
    
    # Relationships
    message = relationship("Message", back_populates="edit_history")

    def __repr__(self) -> str:
        """String representation of MessageEditHistory."""
        return f"<MessageEditHistory(id={self.id}, message_id={self.message_id})>"

    def to_dict(self) -> dict:
        """Convert message edit history to dictionary."""
        return {
            "id": self.id,
            "message_id": self.message_id,
            "previous_content": self.previous_content,
            "new_content": self.new_content,
            "edited_at": self.edited_at.isoformat(),
            "edit_reason": self.edit_reason,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }
