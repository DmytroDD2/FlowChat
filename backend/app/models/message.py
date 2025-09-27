"""Message model definition."""

from datetime import datetime
from enum import Enum
from typing import Optional

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Enum as SQLEnum,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database.base import Base


class MessageType(str, Enum):
    """Message type enumeration."""

    TEXT = "text"
    IMAGE = "image"
    FILE = "file"
    VIDEO = "video"
    AUDIO = "audio"


class MessageStatus(str, Enum):
    """Message status enumeration."""

    SENT = "sent"
    DELIVERED = "delivered"
    READ = "read"
    FAILED = "failed"


class Message(Base):
    """Message model for chat messages."""

    __tablename__ = "messages"

    # Message content
    content = Column(Text, nullable=False)
    message_type = Column(
        SQLEnum(MessageType), 
        default=MessageType.TEXT, 
        nullable=False
    )
    
    # File attachment fields
    file_url = Column(String(500), nullable=True)
    file_name = Column(String(255), nullable=True)
    file_size = Column(Integer, nullable=True)
    mime_type = Column(String(100), nullable=True)
    
    # Message metadata
    status = Column(
        SQLEnum(MessageStatus), 
        default=MessageStatus.SENT, 
        nullable=False
    )
    is_edited = Column(Boolean, default=False, nullable=False)
    edited_at = Column(DateTime, nullable=True)
    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at = Column(DateTime, nullable=True)
    
    # Timestamps
    sent_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    delivered_at = Column(DateTime, nullable=True)
    read_at = Column(DateTime, nullable=True)
    
    # Foreign keys
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    # file_id = Column(UUID(as_uuid=True), ForeignKey("files.uuid"), nullable=True)  # Commented out - not in database yet
    
    # Relationships
    sender = relationship(
        "User", 
        foreign_keys=[sender_id], 
        back_populates="sent_messages"
    )
    receiver = relationship(
        "User", 
        foreign_keys=[receiver_id], 
        back_populates="received_messages"
    )
    edit_history = relationship(
        "MessageEditHistory",
        back_populates="message",
        cascade="all, delete-orphan"
    )
    attachments = relationship(
        "File",
        back_populates="message",
        cascade="all, delete-orphan"
    )
    # file_attachment = relationship(
    #     "File",
    #     foreign_keys=[file_id],
    #     back_populates="messages",
    #     uselist=False
    # )  # Commented out - file_id not in database yet

    def __repr__(self) -> str:
        """String representation of Message."""
        return f"<Message(id={self.id}, sender_id={self.sender_id}, receiver_id={self.receiver_id})>"

    @property
    def is_delivered(self) -> bool:
        """Check if message is delivered."""
        return self.status in [MessageStatus.DELIVERED, MessageStatus.READ]

    @property
    def is_read(self) -> bool:
        """Check if message is read."""
        return self.status == MessageStatus.READ

    def mark_as_delivered(self) -> None:
        """Mark message as delivered."""
        self.status = MessageStatus.DELIVERED
        self.delivered_at = datetime.utcnow()

    def mark_as_read(self) -> None:
        """Mark message as read."""
        self.status = MessageStatus.READ
        self.read_at = datetime.utcnow()

    def mark_as_edited(self) -> None:
        """Mark message as edited."""
        self.is_edited = True
        self.edited_at = datetime.utcnow()

    def soft_delete(self) -> None:
        """Soft delete the message."""
        self.is_deleted = True
        self.deleted_at = datetime.utcnow()

    def to_dict(self) -> dict:
        """Convert message to dictionary."""
        return {
            "id": self.id,
            "content": self.content,
            "message_type": self.message_type.value,
            "file_url": self.file_url,
            "file_name": self.file_name,
            "file_size": self.file_size,
            "mime_type": self.mime_type,
            "status": self.status.value,
            "is_edited": self.is_edited,
            "edited_at": self.edited_at.isoformat() if self.edited_at else None,
            "is_deleted": self.is_deleted,
            "deleted_at": self.deleted_at.isoformat() if self.deleted_at else None,
            "sent_at": self.sent_at.isoformat(),
            "delivered_at": self.delivered_at.isoformat() if self.delivered_at else None,
            "read_at": self.read_at.isoformat() if self.read_at else None,
            "sender_id": self.sender_id,
            "receiver_id": self.receiver_id,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }
