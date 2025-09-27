"""Application configuration management."""

from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Database Configuration
    database_url: str = Field(..., description="Database connection URL")
    test_database_url: str = Field(..., description="Test database connection URL")

    # JWT Configuration
    jwt_secret_key: str = Field(..., description="JWT secret key for token signing")
    jwt_algorithm: str = Field(default="HS256", description="JWT algorithm")
    jwt_access_token_expire_minutes: int = Field(
        default=30, description="Access token expiration in minutes"
    )
    jwt_refresh_token_expire_days: int = Field(
        default=7, description="Refresh token expiration in days"
    )

    # Application Configuration
    app_name: str = Field(default="FlowChat API", description="Application name")
    app_version: str = Field(default="0.1.0", description="Application version")
    debug: bool = Field(default=False, description="Debug mode")
    host: str = Field(default="0.0.0.0", description="Host to bind to")
    port: int = Field(default=8000, description="Port to bind to")

    # CORS Configuration
    cors_origins: List[str] = Field(
        default=["http://localhost:3000", "http://localhost:5173", "http://localhost:5174"],
        description="Allowed CORS origins"
    )
    cors_allow_credentials: bool = Field(
        default=True, description="Allow credentials in CORS"
    )
    
    # Frontend Configuration
    frontend_url: str = Field(
        default="http://localhost:5173",
        description="Frontend URL"
    )

    # File Upload Configuration
    max_file_size: int = Field(
        default=52428800, description="Maximum file size in bytes (50MB)"
    )
    allowed_file_types: List[str] = Field(
        default=[
            # Image formats
            "image/jpeg",
            "image/png",
            "image/gif",
            "image/webp",
            "image/svg+xml",
            "image/bmp",
            "image/tiff",
            
            # Video formats
            "video/mp4",
            "video/avi",
            "video/mov",
            "video/webm",
            "video/quicktime",
            "video/x-msvideo",
            "video/3gpp",
            "video/x-flv",
            
            # Audio formats
            "audio/mp3",
            "audio/mpeg",
            "audio/wav",
            "audio/x-wav",
            "audio/ogg",
            "audio/x-m4a",
            "audio/aac",
            "audio/flac",
            "audio/x-ms-wma",
            
            # Document formats
            "application/pdf",
            "text/plain",
            "text/csv",
            "text/html",
            "text/css",
            "text/javascript",
            "text/xml",
            "application/json",
            "application/xml",
            
            # Microsoft Office formats
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "application/rtf",
            
            # Archive formats
            "application/zip",
            "application/x-rar-compressed",
            "application/x-7z-compressed",
            "application/x-tar",
            "application/gzip",
            
            # Other common formats
            "application/octet-stream",  # Generic binary files
            "application/x-executable",  # Executable files (be careful with this)
        ],
        description="Allowed file types for upload"
    )
    upload_dir: str = Field(
        default="uploads", description="Directory for file uploads"
    )
    thumbnail_dir: str = Field(
        default="thumbnails", description="Directory for file thumbnails"
    )


    # Redis Configuration
    redis_url: str = Field(
        default="redis://localhost:6379/0", description="Redis connection URL"
    )

    # Logging Configuration
    log_level: str = Field(default="ERROR", description="Logging level")
    log_format: str = Field(
        default="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
        description="Logging format"
    )

    class Config:
        """Pydantic configuration."""

        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


# Global settings instance
settings = Settings()
