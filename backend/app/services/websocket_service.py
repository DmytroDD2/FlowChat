"""WebSocket service for real-time messaging operations."""

import json
import logging
from typing import Dict, List, Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_db
from app.models.message import Message, MessageStatus, MessageType
from app.services.message_service import MessageService
from app.services.notification_service import NotificationService
from app.api.websocket.connection_manager import connection_manager

logger = logging.getLogger(__name__)


class WebSocketService:
    """Service for WebSocket operations and real-time messaging."""

    def __init__(self, db: AsyncSession) -> None:
        """Initialize WebSocket service."""
        self.db = db
        self.message_service = MessageService(db)
        self.notification_service = NotificationService(db)

    async def send_message(
        self,
        content: str,
        message_type: MessageType,
        sender_id: int,
        receiver_id: int,
        file_url: Optional[str] = None,
        file_name: Optional[str] = None,
        file_size: Optional[int] = None,
        mime_type: Optional[str] = None,
    ) -> Optional[Message]:
        """Send a message and broadcast it via WebSocket."""
        try:
            # Create message in database
            message = await self.message_service.create_message(
                content=content,
                message_type=message_type,
                sender_id=sender_id,
                receiver_id=receiver_id,
                file_url=file_url,
                file_name=file_name,
                file_size=file_size,
                mime_type=mime_type,
            )
            
            # Prepare message for broadcasting
            message_data = {
                "type": "new_message",
                "message": {
                    "id": message.id,
                    "content": message.content,
                    "message_type": message.message_type.value,
                    "file_url": message.file_url,
                    "file_name": message.file_name,
                    "file_size": message.file_size,
                    "mime_type": message.mime_type,
                    "status": message.status.value,
                    "is_edited": message.is_edited,
                    "edited_at": message.edited_at.isoformat() if message.edited_at else None,
                    "is_deleted": message.is_deleted,
                    "deleted_at": message.deleted_at.isoformat() if message.deleted_at else None,
                    "sent_at": message.sent_at.isoformat(),
                    "delivered_at": message.delivered_at.isoformat() if message.delivered_at else None,
                    "read_at": message.read_at.isoformat() if message.read_at else None,
                    "sender_id": message.sender_id,
                    "receiver_id": message.receiver_id,
                    "created_at": message.created_at.isoformat(),
                    "updated_at": message.updated_at.isoformat(),
                }
            }
            
            # Broadcast message to sender and receiver
            await connection_manager.broadcast_message(
                message_data, 
                sender_id, 
                receiver_id
            )
            
            # Send notification to receiver
            await self.notification_service.send_message_notification(
                message_id=message.id,
                sender_id=sender_id,
                receiver_id=receiver_id,
                message_content=content,
                message_type=message_type.value,
            )
            
            # Mark as delivered if receiver is online
            if await connection_manager.is_user_online(receiver_id):
                await self.message_service.update_message_status(
                    message.id, 
                    MessageStatus.DELIVERED
                )
                
                # Send delivery confirmation to sender
                await self.notification_service.send_delivery_confirmation(
                    message_id=message.id,
                    sender_id=sender_id,
                    status="delivered"
                )
            
            return message
            
        except Exception as e:
            logger.error(f"Error sending message via WebSocket: {e}")
            return None

    async def send_typing_indicator(
        self,
        user_id: int,
        receiver_id: int,
        is_typing: bool,
    ) -> bool:
        """Send typing indicator to receiver."""
        try:
            # Send via connection manager
            await connection_manager.send_typing_indicator(
                user_id, 
                receiver_id, 
                is_typing
            )
            
            # Send notification
            await self.notification_service.send_typing_notification(
                sender_id=user_id,
                receiver_id=receiver_id,
                is_typing=is_typing,
            )
            
            return True
            
        except Exception as e:
            logger.error(f"Error sending typing indicator: {e}")
            return False

    async def mark_messages_as_read(
        self,
        user_id: int,
        sender_id: int,
    ) -> int:
        """Mark messages as read and notify sender."""
        try:
            # Mark messages as read in database
            count = await self.message_service.mark_messages_as_read(user_id, sender_id)
            
            if count > 0:
                # Send read confirmation to sender
                await self.notification_service.send_read_confirmation(
                    message_id=0,  # We don't have a specific message ID here
                    sender_id=sender_id,
                    receiver_id=user_id,
                )
            
            return count
            
        except Exception as e:
            logger.error(f"Error marking messages as read: {e}")
            return 0

    async def update_message_status(
        self,
        message_id: int,
        status: MessageStatus,
        user_id: int,
    ) -> bool:
        """Update message status and notify relevant users."""
        try:
            # Update status in database
            await self.message_service.update_message_status(message_id, status)
            
            # Get message details
            message = await self.message_service.get_message_by_id(message_id)
            if not message:
                return False
            
            # Send status update to sender
            await connection_manager.send_message_status_update(
                message_id=message_id,
                status=status.value,
                user_id=message.sender_id,
            )
            
            return True
            
        except Exception as e:
            logger.error(f"Error updating message status: {e}")
            return False

    async def get_online_users(self) -> List[int]:
        """Get list of online user IDs."""
        return await connection_manager.get_online_users()

    async def is_user_online(self, user_id: int) -> bool:
        """Check if user is online."""
        return await connection_manager.is_user_online(user_id)

    async def send_user_status_update(
        self,
        user_id: int,
        is_online: bool,
    ) -> int:
        """Send user status update to all connected users."""
        try:
            # Update status via connection manager
            await connection_manager.send_user_status_update(user_id, is_online)
            
            # Send notification
            count = await self.notification_service.send_user_status_notification(
                user_id=user_id,
                is_online=is_online,
            )
            
            return count
            
        except Exception as e:
            logger.error(f"Error sending user status update: {e}")
            return 0

    async def send_system_message(
        self,
        message: str,
        user_id: Optional[int] = None,
        notification_type: str = "info",
    ) -> int:
        """Send system message to user or all users."""
        try:
            if user_id:
                # Send to specific user
                success = await self.notification_service.send_system_notification(
                    user_id=user_id,
                    message=message,
                    notification_type=notification_type,
                )
                return 1 if success else 0
            else:
                # Broadcast to all users
                count = await self.notification_service.broadcast_system_notification(
                    message=message,
                    notification_type=notification_type,
                )
                return count
                
        except Exception as e:
            logger.error(f"Error sending system message: {e}")
            return 0

    async def get_connection_stats(self) -> Dict[str, int]:
        """Get WebSocket connection statistics."""
        try:
            online_users = await connection_manager.get_online_users()
            total_connections = sum(
                len(connections) 
                for connections in connection_manager.active_connections.values()
            )
            
            return {
                "online_users": len(online_users),
                "total_connections": total_connections,
                "typing_users": len(connection_manager.typing_users),
            }
            
        except Exception as e:
            logger.error(f"Error getting connection stats: {e}")
            return {
                "online_users": 0,
                "total_connections": 0,
                "typing_users": 0,
            }


# Global WebSocket service instance
async def get_websocket_service() -> WebSocketService:
    """Get WebSocket service instance."""
    async for db in get_db():
        return WebSocketService(db)


