"""WebSocket connection manager for real-time messaging."""

import json
import logging
import time
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Set
from uuid import UUID, uuid4

from fastapi import WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_db
from app.models.user import User
from app.services.message_service import MessageService
from app.services.user_service import UserService
from app.services.cache_service import cache_service, CacheKeys

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages WebSocket connections for real-time messaging."""

    def __init__(self) -> None:
        """Initialize connection manager."""
        # Active connections: {user_id: {connection_id: websocket}}
        self.active_connections: Dict[int, Dict[UUID, WebSocket]] = {}
        # Connection to user mapping: {connection_id: user_id}
        self.connection_to_user: Dict[UUID, int] = {}
        # Typing indicators: {user_id: {receiver_id: timestamp}}
        self.typing_users: Dict[int, Dict[int, float]] = {}
        # Pending message acknowledgments: {message_id: {user_id: timestamp}}
        self.pending_acks: Dict[int, Dict[int, float]] = {}
        # Message queue for offline users: {user_id: [message_data]}
        self.offline_message_queue: Dict[int, List[dict]] = {}
        # Connection recovery tokens: {user_id: {connection_id: token}}
        self.recovery_tokens: Dict[int, Dict[UUID, str]] = {}
        # Last activity timestamps: {connection_id: timestamp}
        self.last_activity: Dict[UUID, float] = {}

    async def connect(self, websocket: WebSocket, user_id: int) -> UUID:
        """Accept a WebSocket connection and register the user."""
        await websocket.accept()
        
        connection_id = uuid4()
        
        # Register connection
        if user_id not in self.active_connections:
            self.active_connections[user_id] = {}
        
        self.active_connections[user_id][connection_id] = websocket
        self.connection_to_user[connection_id] = user_id
        
        # Generate recovery token
        recovery_token = str(uuid4())
        if user_id not in self.recovery_tokens:
            self.recovery_tokens[user_id] = {}
        self.recovery_tokens[user_id][connection_id] = recovery_token
        
        # Update last activity
        self.last_activity[connection_id] = time.time()
        
        # Update user online status
        await self._update_user_online_status(user_id, True)
        
        # Notify other users that this user is online
        await self._broadcast_user_status(user_id, True)
        
        # Send recovery token to client
        await self.send_personal_message({
            "type": "connection_established",
            "connection_id": str(connection_id),
            "recovery_token": recovery_token,
        }, user_id, connection_id)
        
        # Deliver queued messages for offline user
        await self._deliver_queued_messages(user_id)
        
        logger.info(f"User {user_id} connected with connection {connection_id}")
        
        return connection_id

    async def disconnect(self, connection_id: UUID) -> None:
        """Disconnect a WebSocket connection."""
        if connection_id not in self.connection_to_user:
            return
        
        user_id = self.connection_to_user[connection_id]
        
        # Remove connection
        if user_id in self.active_connections:
            if connection_id in self.active_connections[user_id]:
                del self.active_connections[user_id][connection_id]
            
            # If no more connections for this user, mark as offline
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
                await self._update_user_online_status(user_id, False)
                await self._broadcast_user_status(user_id, False)
        
        del self.connection_to_user[connection_id]
        
        # Clean up recovery tokens
        if user_id in self.recovery_tokens and connection_id in self.recovery_tokens[user_id]:
            del self.recovery_tokens[user_id][connection_id]
            if not self.recovery_tokens[user_id]:
                del self.recovery_tokens[user_id]
        
        # Clean up last activity
        if connection_id in self.last_activity:
            del self.last_activity[connection_id]
        
        # Clean up typing indicators
        if user_id in self.typing_users:
            del self.typing_users[user_id]
        
        logger.info(f"User {user_id} disconnected connection {connection_id}")

    async def send_personal_message(
        self, 
        message: dict, 
        user_id: int,
        connection_id: Optional[UUID] = None
    ) -> bool:
        """Send a message to a specific user."""
        if user_id not in self.active_connections:
            return False
        
        # If specific connection is provided, send only to that connection
        if connection_id and connection_id in self.active_connections[user_id]:
            try:
                await self.active_connections[user_id][connection_id].send_text(
                    json.dumps(message)
                )
                return True
            except Exception as e:
                logger.error(f"Error sending message to user {user_id}: {e}")
                return False
        
        # Send to all connections of the user
        success = False
        for conn_id, websocket in list(self.active_connections[user_id].items()):
            try:
                await websocket.send_text(json.dumps(message))
                success = True
            except Exception as e:
                logger.error(f"Error sending message to user {user_id}: {e}")
                # Remove failed connection
                await self.disconnect(conn_id)
        
        return success

    async def broadcast_message(
        self, 
        message: dict, 
        sender_id: int, 
        receiver_id: int
    ) -> None:
        """Broadcast a message to sender and receiver."""
        # Send to receiver
        await self.send_personal_message(message, receiver_id)
        
        # Send to sender (for confirmation)
        await self.send_personal_message(message, sender_id)

    async def send_typing_indicator(
        self, 
        user_id: int, 
        receiver_id: int, 
        is_typing: bool
    ) -> None:
        """Send typing indicator to receiver."""
        if is_typing:
            self.typing_users[user_id] = {
                receiver_id: time.time()
            }
        else:
            if user_id in self.typing_users:
                del self.typing_users[user_id]
        
        message = {
            "type": "typing_indicator",
            "user_id": user_id,
            "is_typing": is_typing,
        }
        
        await self.send_personal_message(message, receiver_id)

    async def send_message_status_update(
        self, 
        message_id: int, 
        status: str, 
        user_id: int
    ) -> None:
        """Send message status update to user."""
        message = {
            "type": "message_status_update",
            "message_id": message_id,
            "status": status,
        }
        
        await self.send_personal_message(message, user_id)

    async def send_user_status_update(
        self, 
        user_id: int, 
        is_online: bool
    ) -> None:
        """Send user online/offline status update to all connected users."""
        message = {
            "type": "user_status_update",
            "user_id": user_id,
            "is_online": is_online,
        }
        
        # Send to all connected users
        for connected_user_id in self.active_connections:
            if connected_user_id != user_id:
                await self.send_personal_message(message, connected_user_id)

    async def get_online_users(self) -> List[int]:
        """Get list of online user IDs."""
        return list(self.active_connections.keys())

    async def is_user_online(self, user_id: int) -> bool:
        """Check if a user is online."""
        return user_id in self.active_connections

    async def _update_user_online_status(self, user_id: int, is_online: bool) -> None:
        """Update user online status in database."""
        try:
            # Get database session
            async for db in get_db():
                user_service = UserService()
                await user_service.update_user_online_status(db, user_id, is_online)
                break
        except Exception as e:
            logger.error(f"Error updating user online status: {e}")

    async def _broadcast_user_status(self, user_id: int, is_online: bool) -> None:
        """Broadcast user status to all connected users."""
        await self.send_user_status_update(user_id, is_online)

    async def cleanup_typing_indicators(self) -> None:
        """Clean up old typing indicators (older than 10 seconds)."""
        import time
        current_time = time.time()
        
        for user_id in list(self.typing_users.keys()):
            for receiver_id in list(self.typing_users[user_id].keys()):
                if current_time - self.typing_users[user_id][receiver_id] > 10:
                    del self.typing_users[user_id][receiver_id]
            
            if not self.typing_users[user_id]:
                del self.typing_users[user_id]

    async def acknowledge_message(self, message_id: int, user_id: int) -> bool:
        """Acknowledge receipt of a message."""
        if message_id in self.pending_acks and user_id in self.pending_acks[message_id]:
            del self.pending_acks[message_id][user_id]
            if not self.pending_acks[message_id]:
                del self.pending_acks[message_id]
            
            # Update message status in database
            try:
                async for db in get_db():
                    message_service = MessageService(db)
                    await message_service.update_message_status(message_id, "delivered")
                    break
            except Exception as e:
                logger.error(f"Error updating message status: {e}")
            
            return True
        return False

    async def queue_message_for_offline_user(self, message: dict, user_id: int) -> None:
        """Queue a message for an offline user."""
        if user_id not in self.offline_message_queue:
            self.offline_message_queue[user_id] = []
        
        # Add timestamp to message
        message["queued_at"] = datetime.utcnow().isoformat()
        self.offline_message_queue[user_id].append(message)
        
        # Limit queue size (keep last 100 messages)
        if len(self.offline_message_queue[user_id]) > 100:
            self.offline_message_queue[user_id] = self.offline_message_queue[user_id][-100:]
        
        logger.info(f"Queued message for offline user {user_id}")

    async def _deliver_queued_messages(self, user_id: int) -> None:
        """Deliver queued messages to a user who just came online."""
        if user_id not in self.offline_message_queue:
            return
        
        queued_messages = self.offline_message_queue[user_id]
        if not queued_messages:
            return
        
        # Send all queued messages
        for message in queued_messages:
            await self.send_personal_message(message, user_id)
        
        # Clear the queue
        del self.offline_message_queue[user_id]
        
        logger.info(f"Delivered {len(queued_messages)} queued messages to user {user_id}")

    async def recover_connection(self, user_id: int, recovery_token: str) -> Optional[UUID]:
        """Recover a connection using a recovery token."""
        if user_id not in self.recovery_tokens:
            return None
        
        for connection_id, token in self.recovery_tokens[user_id].items():
            if token == recovery_token and connection_id in self.connection_to_user:
                # Update last activity
                self.last_activity[connection_id] = time.time()
                return connection_id
        
        return None

    async def send_message_with_acknowledgment(
        self, 
        message: dict, 
        user_id: int,
        message_id: int,
        timeout: int = 30
    ) -> bool:
        """Send a message and wait for acknowledgment."""
        # Add message ID to pending acks
        if message_id not in self.pending_acks:
            self.pending_acks[message_id] = {}
        self.pending_acks[message_id][user_id] = time.time()
        
        # Send message
        success = await self.send_personal_message(message, user_id)
        
        if not success:
            # If user is offline, queue the message
            await self.queue_message_for_offline_user(message, user_id)
            return False
        
        # Wait for acknowledgment (simplified - in real implementation, 
        # you'd use asyncio.wait_for with a timeout)
        return True

    async def cleanup_stale_connections(self, timeout: int = 300) -> None:
        """Clean up stale connections (no activity for timeout seconds)."""
        current_time = time.time()
        stale_connections = []
        
        for connection_id, last_activity in self.last_activity.items():
            if current_time - last_activity > timeout:
                stale_connections.append(connection_id)
        
        for connection_id in stale_connections:
            await self.disconnect(connection_id)
            logger.info(f"Cleaned up stale connection {connection_id}")

    async def get_connection_stats(self) -> dict:
        """Get connection statistics."""
        total_connections = sum(len(connections) for connections in self.active_connections.values())
        online_users = len(self.active_connections)
        queued_messages = sum(len(queue) for queue in self.offline_message_queue.values())
        pending_acks = sum(len(acks) for acks in self.pending_acks.values())
        
        return {
            "total_connections": total_connections,
            "online_users": online_users,
            "queued_messages": queued_messages,
            "pending_acknowledgments": pending_acks,
            "typing_users": len(self.typing_users),
        }


# Global connection manager instance
connection_manager = ConnectionManager()
