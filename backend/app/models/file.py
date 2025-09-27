"""File model for multiple file attachments per message."""

import uuid
from datetime import datetime
from enum import Enum
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship, DeclarativeBase
from app.database.base import Base

class FileType(str, Enum):
    """File type enumeration."""
    IMAGE = "image"
    VIDEO = "video"
    AUDIO = "audio"
    DOCUMENT = "document"
    ARCHIVE = "archive"
    OTHER = "other"


class FileStatus(str, Enum):
    """File status enumeration."""
    UPLOADING = "uploading"
    PROCESSING = "processing"
    READY = "ready"
    FAILED = "failed"
    DELETED = "deleted"


class File(Base):
    """Model for file attachments (both message attachments and general files)."""

    __tablename__ = "files"

    # Override the inherited id field - set it to None to prevent SQLAlchemy from using it
    id = None
    
    # Primary key (UUID)
    uuid = Column(UUID(as_uuid=True), primary_key=True, index=True, default=uuid.uuid4)
    
    # Add common fields from Base class
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Core file information
    original_name = Column(String(255), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_type = Column(String(50), nullable=False)
    
    # File status (simplified)
    status = Column(String(50), default="ready", nullable=False)
    
    # Required database columns (with defaults)
    is_processed = Column(Boolean, default=False, nullable=False)
    is_virus_scanned = Column(Boolean, default=False, nullable=False)
    is_safe = Column(Boolean, default=True, nullable=False)
    is_public = Column(Boolean, default=False, nullable=False)
    
    # Optional database columns
    virus_scan_result = Column(Text, nullable=True)
    thumbnail_path = Column(String(500), nullable=True)
    access_token = Column(String(100), nullable=True)
    last_accessed_at = Column(DateTime, nullable=True)
    expires_at = Column(DateTime, nullable=True)
    
    # User and timestamps
    uploaded_by = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Message attachment support
    message_id = Column(Integer, ForeignKey("messages.id", ondelete="CASCADE"), nullable=True)
    file_description = Column(Text, nullable=True)
    
    # Relationships
    message = relationship("Message", back_populates="attachments")
