"""Test file cleanup when messages are deleted."""

import os
import tempfile
import uuid
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.file import File
from app.models.message import Message
from app.models.user import User
from app.services.message_service import MessageService


class TestMessageFileCleanup:
    """Test file cleanup functionality when messages are deleted."""

    @pytest.fixture
    async def temp_upload_dir(self):
        """Create a temporary upload directory for testing."""
        with tempfile.TemporaryDirectory() as temp_dir:
            uploads_dir = Path(temp_dir) / "uploads"
            uploads_dir.mkdir()
            yield uploads_dir

    @pytest.fixture
    async def test_file(self, temp_upload_dir):
        """Create a test file in the upload directory."""
        test_file_path = temp_upload_dir / "test_file.txt"
        test_file_path.write_text("Test file content")
        return test_file_path

    @pytest.fixture
    async def mock_message_with_attachments(self, test_file):
        """Create a mock message with file attachments."""
        message = Message()
        message.id = 1
        message.sender_id = 1
        message.receiver_id = 2
        message.content = "Test message with file"
        message.file_url = f"/uploads/{test_file.name}"
        
        # Mock file attachment
        attachment = File()
        attachment.uuid = uuid.uuid4()
        attachment.file_path = str(test_file)
        attachment.original_name = "test_file.txt"
        attachment.file_name = test_file.name
        attachment.file_size = 100
        attachment.mime_type = "text/plain"
        attachment.file_type = "document"
        attachment.uploaded_by = 1
        attachment.message_id = 1
        
        message.attachments = [attachment]
        return message

    @pytest.mark.asyncio
    async def test_permanent_delete_removes_file_attachments(
        self, 
        mock_message_with_attachments, 
        temp_upload_dir
    ):
        """Test that permanent message deletion removes file attachments from disk."""
        # Mock database session
        mock_db = AsyncMock(spec=AsyncSession)
        
        # Mock the get_message_by_id function
        with patch('app.services.message_service.get_message_by_id') as mock_get_message:
            mock_get_message.return_value = mock_message_with_attachments
            
            # Mock the delete_message CRUD function
            with patch('app.services.message_service.delete_message') as mock_delete_crud:
                mock_delete_crud.return_value = mock_message_with_attachments
                
                # Mock the file service
                with patch('app.services.file_service.FileService') as mock_file_service_class:
                    mock_file_service = AsyncMock()
                    mock_file_service_class.return_value = mock_file_service
                    mock_file_service.delete_file.return_value = True
                    
                    # Create message service and delete message
                    message_service = MessageService(mock_db)
                    result = await message_service.delete_message(
                        message_id=1, 
                        user_id=1, 
                        permanent=True
                    )
                    
                    # Verify file service was called
                    mock_file_service.delete_file.assert_called_once_with(
                        file_uuid=mock_message_with_attachments.attachments[0].uuid,
                        permanent=True,
                        db=mock_db
                    )
                    
                    # Verify message was deleted
                    mock_delete_crud.assert_called_once_with(
                        mock_db, 1, soft_delete_flag=False
                    )
                    
                    assert result == mock_message_with_attachments

    @pytest.mark.asyncio
    async def test_permanent_delete_removes_legacy_files(
        self, 
        mock_message_with_attachments, 
        temp_upload_dir
    ):
        """Test that permanent message deletion removes legacy file fields from disk."""
        # Mock database session
        mock_db = AsyncMock(spec=AsyncSession)
        
        # Mock the get_message_by_id function
        with patch('app.services.message_service.get_message_by_id') as mock_get_message:
            mock_get_message.return_value = mock_message_with_attachments
            
            # Mock the delete_message CRUD function
            with patch('app.services.message_service.delete_message') as mock_delete_crud:
                mock_delete_crud.return_value = mock_message_with_attachments
                
                # Create message service and delete message
                message_service = MessageService(mock_db)
                
                # Change to the temp directory to test file deletion
                original_cwd = os.getcwd()
                try:
                    os.chdir(temp_upload_dir.parent)
                    result = await message_service.delete_message(
                        message_id=1, 
                        user_id=1, 
                        permanent=True
                    )
                    
                    # Verify the legacy file was deleted
                    assert not temp_upload_dir.joinpath("test_file.txt").exists()
                    
                finally:
                    os.chdir(original_cwd)

    @pytest.mark.asyncio
    async def test_soft_delete_does_not_remove_files(self, mock_message_with_attachments, temp_upload_dir):
        """Test that soft delete does not remove files from disk."""
        # Mock database session
        mock_db = AsyncMock(spec=AsyncSession)
        
        # Mock the get_message_by_id function
        with patch('app.services.message_service.get_message_by_id') as mock_get_message:
            mock_get_message.return_value = mock_message_with_attachments
            
            # Mock the delete_message CRUD function
            with patch('app.services.message_service.delete_message') as mock_delete_crud:
                mock_delete_crud.return_value = mock_message_with_attachments
                
                # Create message service and delete message
                message_service = MessageService(mock_db)
                result = await message_service.delete_message(
                    message_id=1, 
                    user_id=1, 
                    permanent=False  # Soft delete
                )
                
                # Verify file still exists
                assert temp_upload_dir.joinpath("test_file.txt").exists()
                
                # Verify message was soft deleted
                mock_delete_crud.assert_called_once_with(
                    mock_db, 1, soft_delete_flag=True
                )

    @pytest.mark.asyncio
    async def test_file_deletion_error_does_not_prevent_message_deletion(self, mock_message_with_attachments):
        """Test that file deletion errors don't prevent message deletion."""
        # Mock database session
        mock_db = AsyncMock(spec=AsyncSession)
        
        # Mock the get_message_by_id function
        with patch('app.services.message_service.get_message_by_id') as mock_get_message:
            mock_get_message.return_value = mock_message_with_attachments
            
            # Mock the delete_message CRUD function
            with patch('app.services.message_service.delete_message') as mock_delete_crud:
                mock_delete_crud.return_value = mock_message_with_attachments
                
                # Mock the file service to raise an exception
                with patch('app.services.file_service.FileService') as mock_file_service_class:
                    mock_file_service = AsyncMock()
                    mock_file_service_class.return_value = mock_file_service
                    mock_file_service.delete_file.side_effect = Exception("File deletion failed")
                    
                    # Create message service and delete message
                    message_service = MessageService(mock_db)
                    result = await message_service.delete_message(
                        message_id=1, 
                        user_id=1, 
                        permanent=True
                    )
                    
                    # Verify message was still deleted despite file deletion error
                    mock_delete_crud.assert_called_once_with(
                        mock_db, 1, soft_delete_flag=False
                    )
                    
                    assert result == mock_message_with_attachments

    @pytest.mark.asyncio
    async def test_unauthorized_user_cannot_delete_message(self, mock_message_with_attachments):
        """Test that unauthorized users cannot delete messages."""
        # Mock database session
        mock_db = AsyncMock(spec=AsyncSession)
        
        # Mock the get_message_by_id function
        with patch('app.services.message_service.get_message_by_id') as mock_get_message:
            mock_get_message.return_value = mock_message_with_attachments
            
            # Create message service and attempt to delete message
            message_service = MessageService(mock_db)
            
            with pytest.raises(PermissionError, match="You can only delete your own messages"):
                await message_service.delete_message(
                    message_id=1, 
                    user_id=999,  # Different user ID
                    permanent=True
                )

    @pytest.mark.asyncio
    async def test_nonexistent_message_returns_none(self):
        """Test that deleting a nonexistent message returns None."""
        # Mock database session
        mock_db = AsyncMock(spec=AsyncSession)
        
        # Mock the get_message_by_id function to return None
        with patch('app.services.message_service.get_message_by_id') as mock_get_message:
            mock_get_message.return_value = None
            
            # Create message service and delete message
            message_service = MessageService(mock_db)
            result = await message_service.delete_message(
                message_id=999, 
                user_id=1, 
                permanent=True
            )
            
            # Verify None is returned
            assert result is None
