"""Tests for enhanced WebSocket functionality."""

import pytest
import json
import asyncio
from unittest.mock import AsyncMock, patch, MagicMock
from fastapi.testclient import TestClient
from fastapi.websockets import WebSocket

from app.main import app
from app.api.websocket.connection_manager import ConnectionManager


@pytest.mark.asyncio
async def test_connection_recovery_token():
    """Test connection recovery token generation."""
    manager = ConnectionManager()
    mock_websocket = AsyncMock(spec=WebSocket)
    
    # Mock websocket.accept()
    mock_websocket.accept = AsyncMock()
    
    with patch('app.api.websocket.connection_manager.connection_manager._update_user_online_status') as mock_update_status, \
         patch('app.api.websocket.connection_manager.connection_manager._broadcast_user_status') as mock_broadcast_status, \
         patch('app.api.websocket.connection_manager.connection_manager._deliver_queued_messages') as mock_deliver_queued:
        
        connection_id = await manager.connect(mock_websocket, 123)
        
        # Check that recovery token was generated
        assert connection_id in manager.recovery_tokens.get(123, {})
        recovery_token = manager.recovery_tokens[123][connection_id]
        assert recovery_token is not None
        
        # Check that connection was registered
        assert connection_id in manager.active_connections[123]
        assert manager.connection_to_user[connection_id] == 123
        
        # Check that recovery token was sent to client
        mock_websocket.send_text.assert_called_once()
        sent_message = json.loads(mock_websocket.send_text.call_args[0][0])
        assert sent_message["type"] == "connection_established"
        assert sent_message["connection_id"] == str(connection_id)
        assert sent_message["recovery_token"] == recovery_token


@pytest.mark.asyncio
async def test_message_acknowledgment():
    """Test message acknowledgment system."""
    manager = ConnectionManager()
    
    # Add a pending acknowledgment
    manager.pending_acks[123] = {456: 1234567890.0}
    
    with patch('app.api.websocket.connection_manager.get_db') as mock_get_db, \
         patch('app.api.websocket.connection_manager.MessageService') as mock_message_service:
        
        # Mock database and message service
        mock_db = AsyncMock()
        mock_get_db.return_value.__aenter__.return_value = mock_db
        mock_service_instance = AsyncMock()
        mock_message_service.return_value = mock_service_instance
        
        # Test acknowledgment
        result = await manager.acknowledge_message(123, 456)
        
        assert result is True
        assert 123 not in manager.pending_acks  # Should be removed
        mock_service_instance.update_message_status.assert_called_once_with(123, "delivered")


@pytest.mark.asyncio
async def test_offline_message_queue():
    """Test offline message queue functionality."""
    manager = ConnectionManager()
    
    # Test queuing message for offline user
    message = {
        "type": "message",
        "content": "Test message",
        "message_id": 123,
    }
    
    await manager.queue_message_for_offline_user(message, 456)
    
    assert 456 in manager.offline_message_queue
    assert len(manager.offline_message_queue[456]) == 1
    assert manager.offline_message_queue[456][0]["content"] == "Test message"
    assert "queued_at" in manager.offline_message_queue[456][0]
    
    # Test queue size limit
    for i in range(105):  # More than the 100 limit
        await manager.queue_message_for_offline_user(
            {"type": "message", "content": f"Message {i}", "message_id": i},
            456
        )
    
    assert len(manager.offline_message_queue[456]) == 100  # Should be limited to 100


@pytest.mark.asyncio
async def test_deliver_queued_messages():
    """Test delivering queued messages to reconnected user."""
    manager = ConnectionManager()
    mock_websocket = AsyncMock(spec=WebSocket)
    
    # Queue some messages
    manager.offline_message_queue[123] = [
        {"type": "message", "content": "Message 1", "message_id": 1},
        {"type": "message", "content": "Message 2", "message_id": 2},
    ]
    
    # Set up connection
    manager.active_connections[123] = {"conn1": mock_websocket}
    
    # Deliver queued messages
    await manager._deliver_queued_messages(123)
    
    # Check that messages were sent
    assert mock_websocket.send_text.call_count == 2
    
    # Check that queue was cleared
    assert 123 not in manager.offline_message_queue


@pytest.mark.asyncio
async def test_connection_recovery():
    """Test connection recovery using recovery token."""
    manager = ConnectionManager()
    
    # Set up a connection with recovery token
    manager.recovery_tokens[123] = {"conn1": "recovery_token_123"}
    manager.connection_to_user["conn1"] = 123
    
    # Test valid recovery
    recovered_conn = await manager.recover_connection(123, "recovery_token_123")
    assert recovered_conn == "conn1"
    
    # Test invalid recovery
    invalid_conn = await manager.recover_connection(123, "invalid_token")
    assert invalid_conn is None
    
    # Test recovery for non-existent user
    non_existent_conn = await manager.recover_connection(999, "any_token")
    assert non_existent_conn is None


@pytest.mark.asyncio
async def test_message_with_acknowledgment():
    """Test sending message with acknowledgment."""
    manager = ConnectionManager()
    mock_websocket = AsyncMock(spec=WebSocket)
    
    # Set up connection
    manager.active_connections[123] = {"conn1": mock_websocket}
    
    message = {"type": "message", "content": "Test message"}
    
    # Test successful send
    result = await manager.send_message_with_acknowledgment(message, 123, 456)
    
    assert result is True
    assert 456 in manager.pending_acks
    assert 123 in manager.pending_acks[456]
    mock_websocket.send_text.assert_called_once()
    
    # Test send to offline user
    manager.active_connections.clear()
    
    with patch('app.api.websocket.connection_manager.connection_manager.queue_message_for_offline_user') as mock_queue:
        result = await manager.send_message_with_acknowledgment(message, 123, 456)
        
        assert result is False
        mock_queue.assert_called_once_with(message, 123)


@pytest.mark.asyncio
async def test_stale_connection_cleanup():
    """Test stale connection cleanup."""
    manager = ConnectionManager()
    
    # Add some connections with different activity times
    manager.last_activity["conn1"] = 1234567890.0  # Very old
    manager.last_activity["conn2"] = 1234567890.0  # Very old
    manager.last_activity["conn3"] = 1234567890.0 + 400  # Recent
    
    manager.connection_to_user = {
        "conn1": 123,
        "conn2": 456,
        "conn3": 789,
    }
    
    with patch('app.api.websocket.connection_manager.connection_manager.disconnect') as mock_disconnect:
        await manager.cleanup_stale_connections(timeout=300)
        
        # Should disconnect conn1 and conn2 (old), but not conn3 (recent)
        assert mock_disconnect.call_count == 2
        mock_disconnect.assert_any_call("conn1")
        mock_disconnect.assert_any_call("conn2")


@pytest.mark.asyncio
async def test_connection_stats():
    """Test connection statistics."""
    manager = ConnectionManager()
    
    # Set up some test data
    manager.active_connections = {
        123: {"conn1": AsyncMock(), "conn2": AsyncMock()},
        456: {"conn3": AsyncMock()},
    }
    manager.offline_message_queue = {
        123: [{"type": "message", "content": "test"}],
        456: [{"type": "message", "content": "test"}, {"type": "message", "content": "test2"}],
    }
    manager.pending_acks = {
        1: {123: 1234567890.0, 456: 1234567890.0},
        2: {789: 1234567890.0},
    }
    manager.typing_users = {
        123: {456: 1234567890.0},
        789: {123: 1234567890.0},
    }
    
    stats = await manager.get_connection_stats()
    
    assert stats["total_connections"] == 3
    assert stats["online_users"] == 2
    assert stats["queued_messages"] == 3
    assert stats["pending_acknowledgments"] == 3
    assert stats["typing_users"] == 2


@pytest.mark.asyncio
async def test_websocket_enhancements_integration():
    """Test WebSocket enhancements integration."""
    from fastapi.testclient import TestClient
    
    client = TestClient(app)
    
    # Test WebSocket connection with enhancements
    with client.websocket_connect("/api/ws/connect/123") as websocket:
        # Should receive connection established message
        data = websocket.receive_json()
        assert data["type"] == "connection_established"
        assert "connection_id" in data
        assert "recovery_token" in data
        
        # Test sending a message
        message = {
            "type": "message",
            "content": "Test message",
            "receiver_id": 456,
        }
        websocket.send_json(message)
        
        # Test typing indicator
        typing_message = {
            "type": "typing_indicator",
            "receiver_id": 456,
            "is_typing": True,
        }
        websocket.send_json(typing_message)
        
        # Test message acknowledgment
        ack_message = {
            "type": "message_acknowledgment",
            "message_id": 123,
        }
        websocket.send_json(ack_message)


@pytest.mark.asyncio
async def test_connection_manager_cleanup_on_disconnect():
    """Test that connection manager properly cleans up on disconnect."""
    manager = ConnectionManager()
    mock_websocket = AsyncMock(spec=WebSocket)
    
    # Set up connection
    connection_id = await manager.connect(mock_websocket, 123)
    
    # Add some data
    manager.last_activity[connection_id] = 1234567890.0
    manager.recovery_tokens[123][connection_id] = "test_token"
    
    # Disconnect
    await manager.disconnect(connection_id)
    
    # Check cleanup
    assert connection_id not in manager.connection_to_user
    assert connection_id not in manager.last_activity
    assert connection_id not in manager.recovery_tokens.get(123, {})
    assert 123 not in manager.active_connections


@pytest.mark.asyncio
async def test_typing_indicator_cleanup():
    """Test typing indicator cleanup."""
    manager = ConnectionManager()
    
    # Add typing indicators
    manager.typing_users[123] = {456: 1234567890.0}  # Old
    manager.typing_users[789] = {123: 1234567890.0 + 5}  # Recent
    
    # Run cleanup
    await manager.cleanup_typing_indicators()
    
    # Old typing indicator should be removed
    assert 123 not in manager.typing_users
    # Recent typing indicator should remain
    assert 789 in manager.typing_users
