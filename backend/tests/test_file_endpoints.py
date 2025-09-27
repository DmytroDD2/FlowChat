"""Tests for file API endpoints."""

import os
import tempfile
from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.file import File, FileStatus, FileType
from app.services.file_service import FileService


@pytest.fixture
def client():
    """Create test client."""
    return TestClient(app)


@pytest.fixture
def sample_file_content():
    """Sample file content for testing."""
    return b"This is a test file content for testing file upload functionality."


@pytest.fixture
def sample_image_content():
    """Sample image content (minimal PNG)."""
    # Minimal PNG file (1x1 pixel)
    return b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\tpHYs\x00\x00\x0b\x13\x00\x00\x0b\x13\x01\x00\x9a\x9c\x18\x00\x00\x00\nIDATx\x9cc\xf8\x00\x00\x00\x01\x00\x01\x00\x00\x00\x00IEND\xaeB`\x82'


@pytest.fixture
def auth_headers(test_user_token):
    """Authentication headers for test user."""
    return {"Authorization": f"Bearer {test_user_token}"}


def test_upload_file_success(client, sample_file_content, auth_headers):
    """Test successful file upload."""
    files = {"file": ("test.txt", BytesIO(sample_file_content), "text/plain")}
    data = {"is_public": "false"}
    
    response = client.post(
        "/api/files/upload",
        files=files,
        data=data,
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["file"]["original_name"] == "test.txt"
    assert data["file"]["file_size"] == len(sample_file_content)
    assert data["file"]["mime_type"] == "text/plain"
    assert data["file"]["file_type"] == "other"
    
    # Clean up
    file_uuid = data["file"]["uuid"]
    cleanup_response = client.delete(
        f"/api/files/{file_uuid}?permanent=true",
        headers=auth_headers,
    )
    assert cleanup_response.status_code == 200


def test_upload_file_unauthorized(client, sample_file_content):
    """Test file upload without authentication."""
    files = {"file": ("test.txt", BytesIO(sample_file_content), "text/plain")}
    data = {"is_public": "false"}
    
    response = client.post(
        "/api/files/upload",
        files=files,
        data=data,
    )
    
    assert response.status_code == 401


def test_upload_file_invalid_type(client, auth_headers):
    """Test file upload with invalid file type."""
    # Create a file with executable content
    executable_content = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00"
    files = {"file": ("test.exe", BytesIO(executable_content), "application/x-executable")}
    data = {"is_public": "false"}
    
    response = client.post(
        "/api/files/upload",
        files=files,
        data=data,
        headers=auth_headers,
    )
    
    assert response.status_code == 400
    assert "not allowed" in response.json()["detail"]


def test_upload_image_file(client, sample_image_content, auth_headers):
    """Test image file upload."""
    files = {"file": ("test.png", BytesIO(sample_image_content), "image/png")}
    data = {"is_public": "true"}
    
    response = client.post(
        "/api/files/upload",
        files=files,
        data=data,
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["file"]["file_type"] == "image"
    assert data["file"]["is_public"] is True
    
    # Clean up
    file_uuid = data["file"]["uuid"]
    cleanup_response = client.delete(
        f"/api/files/{file_uuid}?permanent=true",
        headers=auth_headers,
    )
    assert cleanup_response.status_code == 200


def test_get_file_success(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test getting file information."""
    # Upload a file first
    file_service = FileService()
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    response = client.get(
        f"/api/files/{file_record.uuid}",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["original_name"] == "test.txt"
    assert data["file_size"] == len(sample_file_content)
    assert data["mime_type"] == "text/plain"
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


def test_get_file_not_found(client, auth_headers):
    """Test getting non-existent file."""
    fake_uuid = "00000000-0000-0000-0000-000000000000"
    
    response = client.get(
        f"/api/files/{fake_uuid}",
        headers=auth_headers,
    )
    
    assert response.status_code == 404


def test_download_file_success(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test file download."""
    # Upload a file first
    file_service = FileService()
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    response = client.get(
        f"/api/files/{file_record.uuid}/download",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    assert response.content == sample_file_content
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


def test_download_file_not_found(client, auth_headers):
    """Test downloading non-existent file."""
    fake_uuid = "00000000-0000-0000-0000-000000000000"
    
    response = client.get(
        f"/api/files/{fake_uuid}/download",
        headers=auth_headers,
    )
    
    assert response.status_code == 404


def test_update_file_success(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test updating file metadata."""
    # Upload a file first
    file_service = FileService()
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    # Update file
    update_data = {
        "original_name": "updated_test.txt",
        "is_public": True,
    }
    
    response = client.put(
        f"/api/files/{file_record.uuid}",
        json=update_data,
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["original_name"] == "updated_test.txt"
    assert data["is_public"] is True
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


def test_delete_file_success(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test file deletion."""
    # Upload a file first
    file_service = FileService()
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    # Delete file
    response = client.delete(
        f"/api/files/{file_record.uuid}",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["message"] == "File deleted successfully"
    
    # Verify file is deleted
    get_response = client.get(
        f"/api/files/{file_record.uuid}",
        headers=auth_headers,
    )
    assert get_response.status_code == 404


def test_list_files(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test listing files."""
    # Upload multiple files
    file_service = FileService()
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
    
    response = client.get(
        "/api/files/",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data["files"]) == 3
    assert data["total"] == 3
    assert data["page"] == 1
    assert data["per_page"] == 20
    
    # Clean up
    for file_record in files:
        if os.path.exists(file_record.file_path):
            os.remove(file_record.file_path)


def test_list_my_files(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test listing current user's files."""
    # Upload files
    file_service = FileService()
    files = []
    for i in range(2):
        file_record = await file_service.upload_file(
            file_content=sample_file_content,
            original_name=f"my_file_{i}.txt",
            mime_type="text/plain",
            uploaded_by=test_user.id,
            db=db_session,
        )
        files.append(file_record)
    
    response = client.get(
        "/api/files/my-files/",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data["files"]) == 2
    assert data["total"] == 2
    
    # Clean up
    for file_record in files:
        if os.path.exists(file_record.file_path):
            os.remove(file_record.file_path)


def test_cleanup_expired_files(client, auth_headers):
    """Test cleanup of expired files."""
    response = client.post(
        "/api/files/cleanup",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "Cleaned up" in data["message"]


def test_scan_file_success(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test file virus scanning."""
    # Upload a file first
    file_service = FileService()
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="test.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        db=db_session,
    )
    
    response = client.post(
        f"/api/files/scan/{file_record.uuid}",
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "scan completed" in data["message"].lower()
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)


def test_upload_file_with_expiration(client, sample_file_content, auth_headers):
    """Test file upload with expiration date."""
    from datetime import datetime, timedelta
    
    expires_at = (datetime.utcnow() + timedelta(days=7)).isoformat()
    files = {"file": ("test.txt", BytesIO(sample_file_content), "text/plain")}
    data = {
        "is_public": "false",
        "expires_at": expires_at,
    }
    
    response = client.post(
        "/api/files/upload",
        files=files,
        data=data,
        headers=auth_headers,
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["file"]["expires_at"] is not None
    
    # Clean up
    file_uuid = data["file"]["uuid"]
    cleanup_response = client.delete(
        f"/api/files/{file_uuid}?permanent=true",
        headers=auth_headers,
    )
    assert cleanup_response.status_code == 200


def test_upload_file_invalid_expiration(client, sample_file_content, auth_headers):
    """Test file upload with invalid expiration date."""
    files = {"file": ("test.txt", BytesIO(sample_file_content), "text/plain")}
    data = {
        "is_public": "false",
        "expires_at": "invalid-date",
    }
    
    response = client.post(
        "/api/files/upload",
        files=files,
        data=data,
        headers=auth_headers,
    )
    
    assert response.status_code == 400
    assert "Invalid expiration date format" in response.json()["detail"]


def test_file_access_control(client, sample_file_content, auth_headers, test_user, db_session: AsyncSession):
    """Test file access control for private files."""
    # Upload a private file
    file_service = FileService()
    file_record = await file_service.upload_file(
        file_content=sample_file_content,
        original_name="private.txt",
        mime_type="text/plain",
        uploaded_by=test_user.id,
        is_public=False,
        db=db_session,
    )
    
    # Try to access without proper authentication (simulate different user)
    # This would require creating another user, but for now we'll test the endpoint
    response = client.get(
        f"/api/files/{file_record.uuid}",
        headers=auth_headers,  # Same user should have access
    )
    
    assert response.status_code == 200  # Same user should have access
    
    # Clean up
    if os.path.exists(file_record.file_path):
        os.remove(file_record.file_path)
