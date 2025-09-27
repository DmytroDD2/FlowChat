"""Tests for message service."""

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.message import Message, MessageType, MessageStatus
from app.services.message_service import MessageService
from tests.conftest import create_test_user


class TestMessageService:
    """Test message service functionality."""

    @pytest.fixture
    async def test_user1(self, db: AsyncSession) -> User:
        """Create test user 1."""
        return await create_test_user(
            db, 
            username="testuser1", 
            email="test1@example.com"
        )

    @pytest.fixture
    async def test_user2(self, db: AsyncSession) -> User:
        """Create test user 2."""
        return await create_test_user(
            db, 
            username="testuser2", 
            email="test2@example.com"
        )

    @pytest.fixture
    def message_service(self, db: AsyncSession) -> MessageService:
        """Create message service instance."""
        return MessageService(db)

    async def test_create_message(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test creating a message."""
        message = await message_service.create_message(
            content="Test message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        assert message is not None
        assert message.content == "Test message"
        assert message.sender_id == test_user1.id
        assert message.receiver_id == test_user2.id
        assert message.status == MessageStatus.SENT
        assert message.message_type == MessageType.TEXT

    async def test_create_message_with_file(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test creating a message with file attachment."""
        message = await message_service.create_message(
            content="File message",
            message_type=MessageType.FILE,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
            file_url="https://example.com/file.pdf",
            file_name="document.pdf",
            file_size=1024,
            mime_type="application/pdf",
        )
        
        assert message is not None
        assert message.file_url == "https://example.com/file.pdf"
        assert message.file_name == "document.pdf"
        assert message.file_size == 1024
        assert message.mime_type == "application/pdf"

    async def test_get_messages_between_users(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test getting messages between users."""
        # Create some messages
        await message_service.create_message(
            content="Message 1",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Message 2",
            message_type=MessageType.TEXT,
            sender_id=test_user2.id,
            receiver_id=test_user1.id,
        )
        await message_service.create_message(
            content="Message 3",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        messages, total, pages = await message_service.get_messages_between_users(
            test_user1.id, test_user2.id, 1, 10
        )
        
        assert total == 3
        assert len(messages) == 3
        assert pages == 1
        # Messages should be ordered by sent_at desc
        assert messages[0].content == "Message 3"
        assert messages[1].content == "Message 2"
        assert messages[2].content == "Message 1"

    async def test_get_messages_pagination(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test message pagination."""
        # Create 25 messages
        for i in range(25):
            await message_service.create_message(
                content=f"Message {i}",
                message_type=MessageType.TEXT,
                sender_id=test_user1.id,
                receiver_id=test_user2.id,
            )
        
        # Test first page
        messages, total, pages = await message_service.get_messages_between_users(
            test_user1.id, test_user2.id, 1, 10
        )
        
        assert total == 25
        assert len(messages) == 10
        assert pages == 3
        
        # Test second page
        messages, total, pages = await message_service.get_messages_between_users(
            test_user1.id, test_user2.id, 2, 10
        )
        
        assert total == 25
        assert len(messages) == 10
        assert pages == 3

    async def test_search_messages(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test searching messages."""
        # Create messages with different content
        await message_service.create_message(
            content="Hello world",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Goodbye world",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Universe is vast",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        # Search for "world"
        messages, total, pages = await message_service.search_messages(
            query="world",
            user_id=test_user1.id,
            page=1,
            size=10
        )
        
        assert total == 2
        assert len(messages) == 2
        assert any("world" in msg.content for msg in messages)

    async def test_search_messages_with_filters(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test searching messages with filters."""
        # Create messages
        await message_service.create_message(
            content="Text message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Image message",
            message_type=MessageType.IMAGE,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        # Search for text messages only
        messages, total, pages = await message_service.search_messages(
            query="message",
            user_id=test_user1.id,
            message_type=MessageType.TEXT,
            page=1,
            size=10
        )
        
        assert total == 1
        assert len(messages) == 1
        assert messages[0].message_type == MessageType.TEXT

    async def test_get_message_by_id(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test getting message by ID."""
        message = await message_service.create_message(
            content="Test message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        retrieved_message = await message_service.get_message_by_id(message.id)
        
        assert retrieved_message is not None
        assert retrieved_message.id == message.id
        assert retrieved_message.content == message.content

    async def test_get_message_by_id_not_found(
        self, 
        message_service: MessageService
    ) -> None:
        """Test getting non-existent message by ID."""
        message = await message_service.get_message_by_id(99999)
        
        assert message is None

    async def test_update_message(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test updating message content."""
        message = await message_service.create_message(
            content="Original content",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        updated_message = await message_service.update_message(
            message.id, "Updated content"
        )
        
        assert updated_message.content == "Updated content"
        assert updated_message.is_edited is True
        assert updated_message.edited_at is not None

    async def test_delete_message(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test soft deleting message."""
        message = await message_service.create_message(
            content="Test message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        await message_service.delete_message(message.id)
        
        # Check if message is soft deleted
        retrieved_message = await message_service.get_message_by_id(message.id)
        assert retrieved_message.is_deleted is True
        assert retrieved_message.deleted_at is not None

    async def test_update_message_status(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test updating message status."""
        message = await message_service.create_message(
            content="Test message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        # Mark as delivered
        await message_service.update_message_status(message.id, MessageStatus.DELIVERED)
        
        updated_message = await message_service.get_message_by_id(message.id)
        assert updated_message.status == MessageStatus.DELIVERED
        assert updated_message.delivered_at is not None

    async def test_mark_messages_as_read(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test marking messages as read."""
        # Create some messages
        message1 = await message_service.create_message(
            content="Message 1",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        message2 = await message_service.create_message(
            content="Message 2",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        # Mark all messages from user1 as read by user2
        count = await message_service.mark_messages_as_read(test_user2.id, test_user1.id)
        
        assert count == 2
        
        # Check if messages are marked as read
        updated_message1 = await message_service.get_message_by_id(message1.id)
        updated_message2 = await message_service.get_message_by_id(message2.id)
        
        assert updated_message1.status == MessageStatus.READ
        assert updated_message2.status == MessageStatus.READ

    async def test_get_unread_count(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test getting unread message count."""
        # Create some unread messages
        await message_service.create_message(
            content="Unread message 1",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Unread message 2",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        # Create a read message
        message = await message_service.create_message(
            content="Read message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.update_message_status(message.id, MessageStatus.READ)
        
        unread_count = await message_service.get_unread_count(test_user2.id)
        
        assert unread_count == 2

    async def test_get_recent_conversations(
        self, 
        message_service: MessageService, 
        test_user1: User, 
        test_user2: User
    ) -> None:
        """Test getting recent conversations."""
        # Create messages between users
        await message_service.create_message(
            content="Message to user2",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Message to user1",
            message_type=MessageType.TEXT,
            sender_id=test_user2.id,
            receiver_id=test_user1.id,
        )
        
        conversations = await message_service.get_recent_conversations(test_user1.id, 10)
        
        assert len(conversations) == 1  # One conversation with user2
        assert conversations[0]["other_user_id"] == test_user2.id
        assert conversations[0]["content"] == "Message to user1"  # Most recent message


