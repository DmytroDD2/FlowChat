"""Pydantic schemas package."""

from .auth import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    LogoutRequest,
    RegisterRequest,
    Token,
    TokenData,
)
from .base import BaseResponse, ErrorResponse, PaginatedResponse
from .file import (
    FileBase,
    FileCreate,
    FileDeleteRequest,
    FileDownloadRequest,
    FileListResponse,
    FileResponse,
    FileSearchRequest,
    FileUpdate,
    FileUploadResponse,
)
from .message import (
    MessageCreate,
    MessageList,
    MessageResponse,
    MessageSearchRequest,
    MessageStatus,
    MessageType,
    MessageUpdate,
)
from .message_edit_history import (
    MessageEditHistoryCreate,
    MessageEditHistoryList,
    MessageEditHistoryResponse,
)
from .user import (
    UserCreate,
    UserProfile,
    UserResponse,
    UserUpdate,
)

__all__ = [
    # Auth schemas
    "AuthResponse",
    "ChangePasswordRequest",
    "LoginRequest",
    "LogoutRequest",
    "RegisterRequest",
    "Token",
    "TokenData",
    # Base schemas
    "BaseResponse",
    "ErrorResponse",
    "PaginatedResponse",
    # File schemas
    "FileBase",
    "FileCreate",
    "FileDeleteRequest",
    "FileDownloadRequest",
    "FileListResponse",
    "FileResponse",
    "FileSearchRequest",
    "FileUpdate",
    "FileUploadResponse",
    # Message schemas
    "MessageCreate",
    "MessageList",
    "MessageResponse",
    "MessageSearchRequest",
    "MessageStatus",
    "MessageType",
    "MessageUpdate",
    # Message edit history schemas
    "MessageEditHistoryCreate",
    "MessageEditHistoryList",
    "MessageEditHistoryResponse",
    # User schemas
    "UserCreate",
    "UserProfile",
    "UserResponse",
    "UserUpdate",
]
