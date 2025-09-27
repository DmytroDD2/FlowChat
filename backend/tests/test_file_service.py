"""Tests for file service."""

import os
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.file import File, FileStatus, FileType
from app.schemas.file import FileCreate, FileSearchRequest, FileUpdate
from app.services.file_service import FileService


@pytest.fixture
def file_service():
    """Create file service instance."""
    return FileService()


@pytest.fixture
def sample_file_content():
    """Sample file content for testing."""
    return b"This is a test file content for testing file upload functionality."


@pytest.fixture
def sample_image_content():
    """Sample image content (minimal PNG)."""
    # Minimal PNG file (1x1 pixel)
    return b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\tpHYs\x00\x00\x0b\x13\x00\x00\x0b\x13\x01\x00\x9a\x9c\x18\x00\x00\x00\nIDATx\x9cc\xf8\x00\x00\x00\x01\x00\x01\x00\x00\x00\x00IEND\xaeB`\x82'


@pytest.mark.asyncio
async def test_upload_file_success(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test successful file upload."""
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        is_public=False,
        db=db_session,
    )
    
    assert file_record is not None
    assert file_record.original_name == "test.txt"
    assert file_record.file_size == len(sample_file_content)
    assert file_record.mime_type == "text/plain"
    assert file_record.file_type == FileType.OTHER
    assert file_record.uploaded_by == test_user.id
    assert file_record.status == FileStatus.READY
    assert file_record.is_processed is True
    assert file_record.is_safe is True
    assert os.path.exists(file_record.file_path)
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_upload_file_invalid_size(file_service, db_session: AsyncSession, test_user):
    """Test file upload with invalid size."""
    # Create a large file content (exceeds max size)
    large_content = b"x" * (11 * 1024 * 1024)  # 11MB
    
    with pytest.raises(ValueError, match="File size exceeds maximum limit"):
        await file_service.upload_file(
            file_content=large_content,
            original_name="large.txt",
            mime_type="text/plain",
            uploaded_by=test_user.id,
            db=db_session,
        )


@pytest.mark.asyncio
async def test_upload_file_invalid_mime_type(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test file upload with invalid MIME type."""
    with pytest.raises(ValueError, match="File type .* is not allowed"):
        await file_service.upload_file(
            file_content=sample_file_content,
            original_name="test.exe",
            mime_type="application/x-executable",
            uploaded_by=test_user.id,
            db=db_session,
        )


@pytest.mark.asyncio
async def test_upload_image_file(file_service, sample_image_content, db_session: AsyncSession, test_user):
    """Test image file upload."""
    file_record = await file_service.upload_file(
        file_content=sample_image_content,
        original_name="test.png",
        mime_type="image/png",
        uploaded_by=test_user.id,
        is_public=True,
        db=db_session,
    )
    
    assert file_record is not None
    assert file_record.file_type == FileType.IMAGE
    assert file_record.is_public is True
    assert os.path.exists(file_record.file_path)
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_get_file(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test getting file by UUID."""
    # Upload a file first
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    # Get the file
    retrieved_file = await file_service.get_file(file_record.uuid, db_session)
    
    assert retrieved_file is not None
    assert retrieved_file.uuid == file_record.uuid
    assert retrieved_file.original_name == "test.txt"
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_update_file(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test updating file metadata."""
    # Upload a file first
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    # Update file
    file_update = FileUpdate(
        original_name="updated_test.txt",
        is_public=True,
    )
    
    updated_file = await file_service.update_file(file_record.uuid, file_update, db_session)
    
    assert updated_file is not None
    assert updated_file.original_name == "updated_test.txt"
    assert updated_file.is_public is True
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_delete_file_soft(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test soft file deletion."""
    # Upload a file first
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    # Soft delete
    success = await file_service.delete_file(file_record.uuid, permanent=False, db=db_session)
    
    assert success is True
    
    # Check file status
    deleted_file = await file_service.get_file(file_record.uuid, db_session)
    assert deleted_file.status == FileStatus.DELETED
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_delete_file_permanent(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test permanent file deletion."""
    # Upload a file first
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    file_path = file_record.file_path
    
    # Permanent delete
    success = await file_service.delete_file(file_record.uuid, permanent=True, db=db_session)
    
    assert success is True
    
    # Check file is removed from database
    deleted_file = await file_service.get_file(file_record.uuid, db_session)
    assert deleted_file is None
    
    # Check file is removed from disk
    assert not os.path.exists(file_path)


@pytest.mark.asyncio
async def test_search_files(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test file search functionality."""
    # Upload multiple files
    files = []
    for i in range(3):
        file_record = await file_service.upload_file(
            file_content=sample_file_content,
            original_name=f"test_{i}.txt",
            mime_type="text/plain",
            uploaded_by=test_user.id,
            db=db_session,
        )
        files.append(file_record)
    
    # Search files
    search_request = FileSearchRequest(
        query="test",
        page=1,
        per_page=10,
    )
    
    found_files, total = await file_service.search_files(search_request, db_session)
    
    assert len(found_files) == 3
    assert total == 3
    
    # Clean up
    for file_record in files:
        if os.path.exists(file_record.file_path):
            os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_search_files_by_type(file_service, sample_file_content, sample_image_content, db_session: AsyncSession, test_user):
    """Test file search by type."""
    # Upload different file types
    text_file = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    image_file = await file_service.upload_file(
        file_content=sample_image_content,
        original_name="test.png",
        mime_type="image/png",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    # Search for images only
    search_request = FileSearchRequest(
        file_type=FileType.IMAGE,
        page=1,
        per_page=10,
    )
    
    found_files, total = await file_service.search_files(search_request, db_session)
    
    assert len(found_files) == 1
    assert total == 1
    assert found_files[0].file_type == FileType.IMAGE
    
    # Clean up
    for file_record in [text_file, image_file]:
        if os.path.exists(file_record.file_path):
            os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_get_user_files(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test getting user's files."""
    # Upload files for the user
    files = []
    for i in range(2):
        file_record = await file_service.upload_file(
            file_content=sample_file_content,
            original_name=f"user_file_{i}.txt",
            mime_type="text/plain",
            uploaded_by=test_user.id,
            db=db_session,
        )
        files.append(file_record)
    
    # Get user files
    user_files, total = await file_service.get_user_files(test_user.id, db=db_session)
    
    assert len(user_files) == 2
    assert total == 2
    
    # Clean up
    for file_record in files:
        if os.path.exists(file_record.file_path):
            os.remove(file_record.file_path)


@pytest.mark.asyncio
async def test_cleanup_expired_files(file_service, sample_file_content, db_session: AsyncSession, test_user):
    """Test cleanup of expired files."""
    # Upload an expired file
    expired_time = datetime.utcnow() - timedelta(days=1)
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="expired.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        expires_at=expired_time,
        db=db_session,
    )
    
    # Clean up expired files
    deleted_count = await file_service.cleanup_expired_files(db_session)
    
    assert deleted_count == 1
    
    # Check file is deleted
    deleted_file = await file_service.get_file(file_record.uuid, db_session)
    assert deleted_file is None


@pytest.mark.asyncio
async def test_file_validation(file_service):
    """Test file validation logic."""
    # Test valid file
    valid_content = b"Valid file content"
    is_valid, message = file_service._validate_file(valid_content, "text/plain", len(valid_content))
    assert is_valid is True
    assert "valid" in message.lower()
    
    # Test invalid file size
    large_content = b"x" * (11 * 1024 * 1024)
    is_valid, message = file_service._validate_file(large_content, "text/plain", len(large_content))
    assert is_valid is False
    assert "size" in message.lower()
    
    # Test invalid MIME type
    is_valid, message = file_service._validate_file(valid_content, "application/x-executable", len(valid_content))
    assert is_valid is False
    assert "not allowed" in message.lower()
    
    # Test empty file
    is_valid, message = file_service._validate_file(b"", "text/plain", 0)
    assert is_valid is False
    assert "empty" in message.lower()


@pytest.mark.asyncio
async def test_file_type_detection(file_service):
    """Test file type detection."""
    assert file_service._get_file_type("image/jpeg") == FileType.IMAGE
    assert file_service._get_file_type("image/png") == FileType.IMAGE
    assert file_service._get_file_type("video/mp4") == FileType.VIDEO
    assert file_service._get_file_type("audio/mp3") == FileType.AUDIO
    assert file_service._get_file_type("application/pdf") == FileType.DOCUMENT
    assert file_service._get_file_type("application/zip") == FileType.ARCHIVE
    assert file_service._get_file_type("text/plain") == FileType.OTHER


# Test removed - _generate_file_path method doesn't exist
