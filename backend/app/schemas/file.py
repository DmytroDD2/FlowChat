"""File schemas for multiple file attachments per message."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, Field, field_validator


class FileBase(BaseModel):
    """Base schema for file attachment."""
    
    file_path: str = Field(..., max_length=500, description="File path")
    original_name: str = Field(..., max_length=255, description="Original file name")
    file_name: str = Field(..., max_length=255, description="File name")
    file_size: int = Field(..., ge=0, description="File size in bytes")
    mime_type: str = Field(..., max_length=100, description="MIME type")
    file_type: str = Field(..., description="File type")
    status: str = Field(..., description="File status")
    uploaded_by: int = Field(..., description="User ID who uploaded the file")
    file_description: Optional[str] = Field(None, description="Optional file description")


class FileCreate(FileBase):
    """Schema for creating a file attachment."""
    pass


class FileUpdate(BaseModel):
    """Schema for updating a file attachment."""
    
    file_url: Optional[str] = Field(None, max_length=500)
    file_name: Optional[str] = Field(None, max_length=255)
    file_size: Optional[int] = Field(None, ge=0)
    mime_type: Optional[str] = Field(None, max_length=100)
    file_description: Optional[str] = None


class FileResponse(FileBase):
    """Schema for file response."""
    
    uuid: str = Field(..., description="File UUID")
    message_id: Optional[int] = Field(None, description="Message ID if attached to a message")
    created_at: datetime
    
    @field_validator('uuid', mode='before')
    @classmethod
    def convert_uuid_to_string(cls, v):
        """Convert UUID object to string if needed."""
        if isinstance(v, UUID):
            return str(v)
        return v
    
    class Config:
        """Pydantic configuration."""
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat(),
        }
    
    @classmethod
    def from_orm(cls, obj):
        """Custom from_orm to handle UUID conversion and relative URL generation."""
        import os
        
        # Convert absolute path to relative URL for serving
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))  # Go up to backend directory
        relative_path = os.path.relpath(obj.file_path, base_dir)
        file_url = f"/{relative_path.replace(os.sep, '/')}"
        
        data = {
            'uuid': str(obj.uuid),  # Convert UUID to string
            'file_path': file_url,  # Use relative URL instead of absolute path
            'original_name': obj.original_name,
            'file_name': obj.file_name,
            'file_size': obj.file_size,
            'mime_type': obj.mime_type,
            'file_type': obj.file_type,
            'status': obj.status,
            'uploaded_by': obj.uploaded_by,
            'file_description': obj.file_description,
            'message_id': obj.message_id,
            'created_at': obj.created_at,
        }
        return cls(**data)


# Additional schemas for file API endpoints
class FileUploadResponse(BaseModel):
    """Schema for file upload response."""
    
    success: bool = Field(..., description="Upload success status")
    message: str = Field(..., description="Response message")
    file: Optional[FileResponse] = Field(None, description="Uploaded file data")
    error: Optional[str] = Field(None, description="Error message if upload failed")


class FileListResponse(BaseModel):
    """Schema for file list response."""
    
    files: List[FileResponse] = Field(..., description="List of files")
    total: int = Field(..., description="Total number of files")
    page: int = Field(..., description="Current page number")
    size: int = Field(..., description="Number of files per page")
    pages: int = Field(..., description="Total number of pages")
    has_next: bool = Field(..., description="Whether there is a next page")
    has_prev: bool = Field(..., description="Whether there is a previous page")


class FileSearchRequest(BaseModel):
    """Schema for file search request."""
    
    query: str = Field(..., min_length=1, max_length=100, description="Search query")
    file_type: Optional[str] = Field(None, description="Filter by file type")
    mime_type: Optional[str] = Field(None, description="Filter by MIME type")
    page: int = Field(default=1, ge=1, description="Page number")
    size: int = Field(default=20, ge=1, le=100, description="Page size")


class FileDeleteRequest(BaseModel):
    """Schema for file delete request."""
    
    file_ids: List[int] = Field(..., min_items=1, description="List of file IDs to delete")


class FileDownloadRequest(BaseModel):
    """Schema for file download request."""
    
    file_id: int = Field(..., description="File ID to download")
    download_type: Optional[str] = Field("original", description="Download type (original, thumbnail, etc.)")


# General file upload schemas (for non-message files like avatars)
class GeneralFileCreate(BaseModel):
    """Schema for creating general files (not message attachments)."""
    
    original_name: str = Field(..., max_length=255, description="Original file name")
    file_name: str = Field(..., max_length=255, description="File name")
    file_path: str = Field(..., max_length=500, description="File path")
    file_size: int = Field(..., ge=0, description="File size in bytes")
    mime_type: str = Field(..., max_length=100, description="MIME type")
    file_type: str = Field(..., description="File type")
    uploaded_by: int = Field(..., description="User ID who uploaded the file")
    status: str = Field(default="uploading", description="File status")
    
    # Required database fields with defaults
    is_processed: bool = Field(default=False, description="Whether file is processed")
    is_virus_scanned: bool = Field(default=False, description="Whether file is virus scanned")
    is_safe: bool = Field(default=True, description="Whether file is safe")
    is_public: bool = Field(default=False, description="Whether file is public")
