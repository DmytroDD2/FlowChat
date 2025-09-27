"""Message Pydantic schemas."""

from datetime import datetime
from enum import Enum
from typing import Optional, List, Union

from pydantic import BaseModel, Field, validator

from app.schemas.base import IDMixin, TimestampMixin
from app.schemas.file import FileResponse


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


class MessageBase(BaseModel):
    """Base message schema with common fields."""

    content: str = Field(..., max_length=10000, description="Message content")
    message_type: MessageType = Field(default=MessageType.TEXT, description="Message type")
    # Support for multiple file attachments with backward compatibility
    file_url: Optional[Union[str, List[str]]] = Field(None, description="File URL(s) - single string or list")
    file_name: Optional[Union[str, List[str]]] = Field(None, description="File name(s) - single string or list")
    file_size: Optional[Union[int, List[int]]] = Field(None, description="File size(s) - single int or list")
    mime_type: Optional[Union[str, List[str]]] = Field(None, description="MIME type(s) - single string or list")

    @validator("content")
    def validate_content(cls, v: str, values: dict) -> str:
        """Validate message content."""
        # Allow empty content for non-text messages (image, file, video, audio)
        message_type = values.get("message_type")
        
        # If content is empty, check if it's allowed
        if not v.strip():
            # If message_type is not TEXT, allow empty content
            if message_type and message_type != MessageType.TEXT:
                return v  # Allow empty content for non-text messages
            
            # If we don't have message_type info, allow it (for existing data)
            if not message_type:
                return v
                
            # Only reject if message_type is explicitly TEXT
            if message_type == MessageType.TEXT:
                raise ValueError("Text messages must have non-empty content")
            
            # Default: allow empty content
            return v
            
        return v.strip()


class MessageCreate(MessageBase):
    """Schema for creating a new message."""

    receiver_id: int = Field(..., description="Receiver user ID")
    attachments: List[dict] = Field(default=[], description="File attachments data")


class MessageUpdate(BaseModel):
    """Schema for updating a message."""

    content: str = Field(..., min_length=1, max_length=10000, description="Updated message content")
    edit_reason: Optional[str] = Field(None, max_length=500, description="Reason for editing the message")
    # File attachment fields for editing - support multiple files with backward compatibility
    file_url: Optional[Union[str, List[str]]] = Field(None, description="Updated file URL(s) - single string or list")
    file_name: Optional[Union[str, List[str]]] = Field(None, description="Updated file name(s) - single string or list")
    file_size: Optional[Union[int, List[int]]] = Field(None, description="Updated file size(s) - single int or list")
    mime_type: Optional[Union[str, List[str]]] = Field(None, description="Updated MIME type(s) - single string or list")
    # Flag to indicate if files should be removed
    remove_files: Optional[bool] = Field(False, description="Whether to remove all file attachments")

    @validator("content")
    def validate_content(cls, v: str) -> str:
        """Validate message content."""
        if not v.strip():
            raise ValueError("Message content cannot be empty")
        return v.strip()
    
    @validator("file_url")
    def validate_file_url(cls, v: Optional[Union[str, List[str]]], values: dict) -> Optional[Union[str, List[str]]]:
        """Validate file URL and related fields."""
        remove_files = values.get("remove_files", False)
        
        # If removing files, clear all file-related fields
        if remove_files:
            return None
            
        return v


class MessageResponse(MessageBase, IDMixin, TimestampMixin):
    """Schema for message response data."""

    status: MessageStatus = Field(..., description="Message status")
    is_edited: bool = Field(..., description="Whether message was edited")
    edited_at: Optional[datetime] = Field(None, description="Edit timestamp")
    is_deleted: bool = Field(..., description="Whether message was deleted")
    deleted_at: Optional[datetime] = Field(None, description="Deletion timestamp")
    sent_at: datetime = Field(..., description="Sent timestamp")
    delivered_at: Optional[datetime] = Field(None, description="Delivered timestamp")
    read_at: Optional[datetime] = Field(None, description="Read timestamp")
    sender_id: int = Field(..., description="Sender user ID")
    receiver_id: int = Field(..., description="Receiver user ID")
    attachments: List[FileResponse] = Field(default=[], description="Message attachments")

    @property
    def is_delivered(self) -> bool:
        """Check if message is delivered."""
        return self.status in [MessageStatus.DELIVERED, MessageStatus.READ]

    @property
    def is_read(self) -> bool:
        """Check if message is read."""
        return self.status == MessageStatus.READ

    class Config:
        """Pydantic configuration."""

        from_attributes = True


class MessageList(BaseModel):
    """Schema for message list response."""

    messages: list[MessageResponse] = Field(..., description="List of messages")
    total: int = Field(..., description="Total number of messages")
    page: int = Field(..., description="Current page number")
    size: int = Field(..., description="Number of messages per page")
    pages: int = Field(..., description="Total number of pages")
    has_next: bool = Field(..., description="Whether there is a next page")
    has_prev: bool = Field(..., description="Whether there is a previous page")


class MessageSearchRequest(BaseModel):
    """Schema for message search request."""

    query: str = Field(..., min_length=1, max_length=100, description="Search query")
    sender_id: Optional[int] = Field(None, description="Filter by sender ID")
    receiver_id: Optional[int] = Field(None, description="Filter by receiver ID")
    message_type: Optional[MessageType] = Field(None, description="Filter by message type")
    date_from: Optional[datetime] = Field(None, description="Filter from date")
    date_to: Optional[datetime] = Field(None, description="Filter to date")
    page: int = Field(default=1, ge=1, description="Page number")
    size: int = Field(default=20, ge=1, le=100, description="Page size")


class TypingIndicator(BaseModel):
    """Schema for typing indicator."""

    user_id: int = Field(..., description="User ID who is typing")
    receiver_id: int = Field(..., description="Receiver user ID")
    is_typing: bool = Field(..., description="Whether user is typing")


class MessageStatusUpdate(BaseModel):
    """Schema for updating message status."""

    message_id: int = Field(..., description="Message ID")
    status: MessageStatus = Field(..., description="New message status")
