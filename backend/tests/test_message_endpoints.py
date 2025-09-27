"""Tests for message API endpoints."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.user import User
from app.models.message import Message, MessageType, MessageStatus
from app.services.message_service import MessageService
from tests.conftest import get_test_db, create_test_user, get_auth_headers


class TestMessageEndpoints:
    """Test message API endpoints."""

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
    async def test_message(self, db: AsyncSession, test_user1: User, test_user2: User) -> Message:
        """Create test message."""
        message_service = MessageService(db)
        return await message_service.create_message(
            content="Test message",
            message_type=MessageType.TEXT,
            sender_id=test_user1.id,
            receiver_id=test_user2.id,
        )

    async def test_create_message_success(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_user2: User,
        db: AsyncSession
    ) -> None:
        """Test successful message creation."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        message_data = {
            "content": "Hello, this is a test message",
            "message_type": "text",
            "receiver_id": test_user2.id
        }
        
        response = client.post("/api/messages/", json=message_data, headers=headers)
        
        assert response.status_code == 201
        data = response.json()
        assert data["content"] == message_data["content"]
        assert data["sender_id"] == test_user1.id
        assert data["receiver_id"] == test_user2.id
        assert data["status"] == "sent"

    async def test_create_message_self_send(
        self, 
        client: TestClient, 
        test_user1: User
    ) -> None:
        """Test creating message to self (should fail)."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        message_data = {
            "content": "Hello, this is a test message",
            "message_type": "text",
            "receiver_id": test_user1.id  # Same as sender
        }
        
        response = client.post("/api/messages/", json=message_data, headers=headers)
        
        assert response.status_code == 400
        assert "Cannot send message to yourself" in response.json()["detail"]

    async def test_get_messages_success(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_user2: User,
        test_message: Message
    ) -> None:
        """Test getting messages between users."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        response = client.get(
            f"/api/messages/?receiver_id={test_user2.id}",
            headers=headers
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 1
        assert len(data["messages"]) == 1
        assert data["messages"][0]["id"] == test_message.id

    async def test_get_messages_pagination(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_user2: User,
        db: AsyncSession
    ) -> None:
        """Test message pagination."""
        # Create multiple messages
        message_service = MessageService(db)
        for i in range(25):
            await message_service.create_message(
                content=f"Test message {i}",
                message_type=MessageType.TEXT,
                sender_id=test_user1.id,
                receiver_id=test_user2.id,
            )
        
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        # Test first page
        response = client.get(
            f"/api/messages/?receiver_id={test_user2.id}&page=1&size=10",
            headers=headers
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["page"] == 1
        assert data["size"] == 10
        assert data["total"] == 25
        assert data["pages"] == 3
        assert len(data["messages"]) == 10

    async def test_search_messages(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_user2: User,
        db: AsyncSession
    ) -> None:
        """Test message search functionality."""
        # Create messages with different content
        message_service = MessageService(db)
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
        
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        search_data = {
            "query": "world",
            "receiver_id": test_user2.id,
            "page": 1,
            "size": 10
        }
        
        response = client.get("/api/messages/search", params=search_data, headers=headers)
        
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 2
        assert len(data["messages"]) == 2

    async def test_get_message_by_id_success(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_message: Message
    ) -> None:
        """Test getting message by ID."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        response = client.get(f"/api/messages/{test_message.id}", headers=headers)
        
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_message.id
        assert data["content"] == test_message.content

    async def test_get_message_by_id_not_found(
        self, 
        client: TestClient, 
        test_user1: User
    ) -> None:
        """Test getting non-existent message."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        response = client.get("/api/messages/99999", headers=headers)
        
        assert response.status_code == 404
        assert "Message not found" in response.json()["detail"]

    async def test_update_message_success(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_message: Message
    ) -> None:
        """Test updating message."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        update_data = {
            "content": "Updated message content"
        }
        
        response = client.put(
            f"/api/messages/{test_message.id}",
            json=update_data,
            headers=headers
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["content"] == update_data["content"]
        assert data["is_edited"] is True

    async def test_update_message_not_sender(
        self, 
        client: TestClient, 
        test_user2: User, 
        test_message: Message
    ) -> None:
        """Test updating message by non-sender (should fail)."""
        headers = await get_auth_headers(client, test_user2.email, "testpassword")
        
        update_data = {
            "content": "Updated message content"
        }
        
        response = client.put(
            f"/api/messages/{test_message.id}",
            json=update_data,
            headers=headers
        )
        
        assert response.status_code == 403
        assert "Only the sender can edit this message" in response.json()["detail"]

    async def test_delete_message_success(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_message: Message
    ) -> None:
        """Test deleting message."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        response = client.delete(f"/api/messages/{test_message.id}", headers=headers)
        
        assert response.status_code == 204

    async def test_delete_message_not_sender(
        self, 
        client: TestClient, 
        test_user2: User, 
        test_message: Message
    ) -> None:
        """Test deleting message by non-sender (should fail)."""
        headers = await get_auth_headers(client, test_user2.email, "testpassword")
        
        response = client.delete(f"/api/messages/{test_message.id}", headers=headers)
        
        assert response.status_code == 403
        assert "Only the sender can delete this message" in response.json()["detail"]

    async def test_update_message_status_success(
        self, 
        client: TestClient, 
        test_user2: User, 
        test_message: Message
    ) -> None:
        """Test updating message status."""
        headers = await get_auth_headers(client, test_user2.email, "testpassword")
        
        response = client.patch(
            f"/api/messages/{test_message.id}/status?status=read",
            headers=headers
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "Message status updated successfully"

    async def test_update_message_status_not_receiver(
        self, 
        client: TestClient, 
        test_user1: User, 
        test_message: Message
    ) -> None:
        """Test updating message status by non-receiver (should fail)."""
        headers = await get_auth_headers(client, test_user1.email, "testpassword")
        
        response = client.patch(
            f"/api/messages/{test_message.id}/status?status=read",
            headers=headers
        )
        
        assert response.status_code == 403
        assert "Only the receiver can update message status" in response.json()["detail"]

    async def test_get_unread_count(
        self, 
        client: TestClient, 
        test_user2: User,
        db: AsyncSession
    ) -> None:
        """Test getting unread message count."""
        # Create some unread messages
        message_service = MessageService(db)
        await message_service.create_message(
            content="Unread message 1",
            message_type=MessageType.TEXT,
            sender_id=1,  # Different sender
            receiver_id=test_user2.id,
        )
        await message_service.create_message(
            content="Unread message 2",
            message_type=MessageType.TEXT,
            sender_id=1,  # Different sender
            receiver_id=test_user2.id,
        )
        
        headers = await get_auth_headers(client, test_user2.email, "testpassword")
        
        response = client.get("/api/messages/unread/count", headers=headers)
        
        assert response.status_code == 200
        data = response.json()
        assert data["unread_count"] == 2


