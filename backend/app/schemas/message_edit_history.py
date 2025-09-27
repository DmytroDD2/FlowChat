"""Message edit history schemas."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class MessageEditHistoryBase(BaseModel):
    """Base message edit history schema."""
    
    previous_content: str = Field(..., description="Previous message content")
    new_content: str = Field(..., description="New message content")
    edit_reason: Optional[str] = Field(None, description="Reason for edit")


class MessageEditHistoryCreate(MessageEditHistoryBase):
    """Schema for creating message edit history."""
    
    message_id: int = Field(..., description="ID of the message being edited")


class MessageEditHistoryResponse(MessageEditHistoryBase):
    """Schema for message edit history response."""
    
    id: int
    message_id: int
    edited_at: datetime
    created_at: datetime
    updated_at: datetime
    
    class Config:
        """Pydantic config."""
        from_attributes = True


class MessageEditHistoryList(BaseModel):
    """Schema for message edit history list response."""
    
    edit_history: list[MessageEditHistoryResponse]
    total: int
    page: int
    size: int
    pages: int
    has_next: bool
    has_prev: bool
