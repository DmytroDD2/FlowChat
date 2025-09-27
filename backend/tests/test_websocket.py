"""Tests for WebSocket functionality."""

import json
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.user import User
from app.models.message import Message, MessageType, MessageStatus
from app.api.websocket.connection_manager import ConnectionManager
from app.api.websocket.message_handler import MessageHandler
from tests.conftest import get_test_db, create_test_user


class TestWebSocketConnectionManager:
    """Test WebSocket connection manager."""

    @pytest.fixture
    def connection_manager(self) -> ConnectionManager:
        """Create connection manager instance."""
        return ConnectionManager()

    @pytest.fixture
    def mock_websocket(self):
        """Create mock WebSocket."""
        class MockWebSocket:
            def __init__(self):
                self.sent_messages = []
                self.accepted = False
            
            async def accept(self):
                self.accepted = True
            
            async def send_text(self, data: str):
                self.sent_messages.append(data)
            
            async def receive_text(self):
                return json.dumps({"type": "ping"})
        
        return MockWebSocket()

    async def test_connect_user(self, connection_manager: ConnectionManager, mock_websocket) -> None:
        """Test connecting a user."""
        user_id = 1
        
        connection_id = await connection_manager.connect(mock_websocket, user_id)
        
        assert connection_id is not None
        assert user_id in connection_manager.active_connections
        assert connection_id in connection_manager.active_connections[user_id]
        assert connection_id in connection_manager.connection_to_user
        assert connection_manager.connection_to_user[connection_id] == user_id

    async def test_disconnect_user(self, connection_manager: ConnectionManager, mock_websocket) -> None:
        """Test disconnecting a user."""
        user_id = 1
        
        connection_id = await connection_manager.connect(mock_websocket, user_id)
        await connection_manager.disconnect(connection_id)
        
        assert user_id not in connection_manager.active_connections
        assert connection_id not in connection_manager.connection_to_user

    async def test_send_personal_message(self, connection_manager: ConnectionManager, mock_websocket) -> None:
        """Test sending personal message."""
        user_id = 1
        connection_id = await connection_manager.connect(mock_websocket, user_id)
        
        message = {"type": "test", "content": "Hello"}
        success = await connection_manager.send_personal_message(message, user_id, connection_id)
        
        assert success is True
        assert len(mock_websocket.sent_messages) == 1
        assert json.loads(mock_websocket.sent_messages[0]) == message

    async def test_send_typing_indicator(self, connection_manager: ConnectionManager, mock_websocket) -> None:
        """Test sending typing indicator."""
        user_id = 1
        receiver_id = 2
        
        connection_id = await connection_manager.connect(mock_websocket, user_id)
        
        await connection_manager.send_typing_indicator(user_id, receiver_id, True)
        
        # Check if typing indicator was recorded
        assert user_id in connection_manager.typing_users
        assert receiver_id in connection_manager.typing_users[user_id]

    async def test_get_online_users(self, connection_manager: ConnectionManager, mock_websocket) -> None:
        """Test getting online users."""
        user1_id = 1
        user2_id = 2
        
        await connection_manager.connect(mock_websocket, user1_id)
        await connection_manager.connect(mock_websocket, user2_id)
        
        online_users = await connection_manager.get_online_users()
        
        assert user1_id in online_users
        assert user2_id in online_users
        assert len(online_users) == 2

    async def test_is_user_online(self, connection_manager: ConnectionManager, mock_websocket) -> None:
        """Test checking if user is online."""
        user_id = 1
        
        assert await connection_manager.is_user_online(user_id) is False
        
        await connection_manager.connect(mock_websocket, user_id)
        
        assert await connection_manager.is_user_online(user_id) is True


class TestMessageHandler:
    """Test WebSocket message handler."""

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
    def mock_websocket(self):
        """Create mock WebSocket."""
        class MockWebSocket:
            def __init__(self):
                self.sent_messages = []
            
            async def send_text(self, data: str):
                self.sent_messages.append(data)
        
        return MockWebSocket()

    async def test_handle_send_message(
        self, 
        db: AsyncSession, 
        test_user1: User, 
        test_user2: User,
        mock_websocket
    ) -> None:
        """Test handling send message."""
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "send_message",
            "content": "Hello, this is a test message",
            "receiver_id": test_user2.id,
            "message_type": "text"
        }
        
        await handler.handle_message(mock_websocket, test_user1.id, connection_id, message_data)
        
        # Check if message was created in database
        from app.services.message_service import MessageService
        message_service = MessageService(db)
        messages = await message_service.get_messages_between_users(
            test_user1.id, test_user2.id, 1, 10
        )
        
        assert len(messages[0]) == 1
        assert messages[0][0].content == message_data["content"]

    async def test_handle_typing_indicator(
        self, 
        db: AsyncSession, 
        test_user1: User, 
        test_user2: User,
        mock_websocket
    ) -> None:
        """Test handling typing indicator."""
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "typing_indicator",
            "receiver_id": test_user2.id,
            "is_typing": True
        }
        
        await handler.handle_message(mock_websocket, test_user1.id, connection_id, message_data)
        
        # Check if typing indicator was sent (would be sent via connection manager in real scenario)
        # This test verifies the handler processes the message without errors

    async def test_handle_mark_as_read(
        self, 
        db: AsyncSession, 
        test_user1: User, 
        test_user2: User,
        mock_websocket
    ) -> None:
        """Test handling mark as read."""
        # Create a message first
        from app.services.message_service import MessageService
        message_service = MessageService(db)
        message = await message_service.create_message(
            content="Test message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )
        
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "mark_as_read",
            "sender_id": test_user1.id
        }
        
        await handler.handle_message(mock_websocket, test_user2.id, connection_id, message_data)
        
        # Check if message was marked as read
        updated_message = await message_service.get_message_by_id(message.id)
        assert updated_message.status == MessageStatus.READ

    async def test_handle_get_online_users(
        self, 
        db: AsyncSession, 
        test_user1: User,
        mock_websocket
    ) -> None:
        """Test handling get online users."""
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "get_online_users"
        }
        
        await handler.handle_message(mock_websocket, test_user1.id, connection_id, message_data)
        
        # Check if response was sent
        assert len(mock_websocket.sent_messages) == 1
        response = json.loads(mock_websocket.sent_messages[0])
        assert response["type"] == "online_users"

    async def test_handle_ping(
        self, 
        db: AsyncSession, 
        test_user1: User,
        mock_websocket
    ) -> None:
        """Test handling ping message."""
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "ping"
        }
        
        await handler.handle_message(mock_websocket, test_user1.id, connection_id, message_data)
        
        # Check if pong response was sent
        assert len(mock_websocket.sent_messages) == 1
        response = json.loads(mock_websocket.sent_messages[0])
        assert response["type"] == "pong"

    async def test_handle_unknown_message_type(
        self, 
        db: AsyncSession, 
        test_user1: User,
        mock_websocket
    ) -> None:
        """Test handling unknown message type."""
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "unknown_type"
        }
        
        await handler.handle_message(mock_websocket, test_user1.id, connection_id, message_data)
        
        # Check if error response was sent
        assert len(mock_websocket.sent_messages) == 1
        response = json.loads(mock_websocket.sent_messages[0])
        assert response["type"] == "error"
        assert "Unknown message type" in response["message"]

    async def test_handle_invalid_message_data(
        self, 
        db: AsyncSession, 
        test_user1: User,
        mock_websocket
    ) -> None:
        """Test handling invalid message data."""
        handler = MessageHandler(db)
        connection_id = "test-connection-id"
        
        message_data = {
            "type": "send_message",
            "content": "",  # Empty content should fail
            "receiver_id": 999  # Non-existent receiver
        }
        
        await handler.handle_message(mock_websocket, test_user1.id, connection_id, message_data)
        
        # Check if error response was sent
        assert len(mock_websocket.sent_messages) == 1
        response = json.loads(mock_websocket.sent_messages[0])
        assert response["type"] == "error"


