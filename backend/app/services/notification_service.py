"""Notification service for message notifications."""

import logging
import time
from typing import Dict, List, Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_db
from app.models.user import User
from app.services.user_service import UserService
from app.api.websocket.connection_manager import connection_manager

logger = logging.getLogger(__name__)


class NotificationService:
    """Service for handling message notifications."""

    def __init__(self, db: AsyncSession) -> None:
        """Initialize notification service."""
        self.db = db
        self.user_service = UserService(db)

    async def send_message_notification(
        self,
        message_id: int,
        sender_id: int,
        receiver_id: int,
        message_content: str,
        message_type: str = "text",
    ) -> bool:
        """Send message notification to receiver."""
        try:
            # Check if receiver is online
            if not await connection_manager.is_user_online(receiver_id):
                # User is offline, could implement push notifications here
                logger.info(f"User {receiver_id} is offline, message queued")
                return False
            
            # Get sender information
            sender = await self.user_service.get_user_by_id(sender_id)
            if not sender:
                logger.error(f"Sender {sender_id} not found")
                return False
            
            # Prepare notification
            notification = {
                "type": "message_notification",
                "message_id": message_id,
                "sender": {
                    "id": sender.id,
                    "username": sender.username,
                    "first_name": sender.first_name,
                    "last_name": sender.last_name,
                    "avatar_url": sender.avatar_url,
                },
                "content": message_content[:100] + "..." if len(message_content) > 100 else message_content,
                "message_type": message_type,
                "timestamp": time.time(),
            }
            
            # Send notification
            success = await connection_manager.send_personal_message(
                notification, 
                receiver_id
            )
            
            if success:
                logger.info(f"Message notification sent to user {receiver_id}")
            else:
                logger.warning(f"Failed to send notification to user {receiver_id}")
            
            return success
            
        except Exception as e:
            logger.error(f"Error sending message notification: {e}")
            return False

    async def send_typing_notification(
        self,
        sender_id: int,
        receiver_id: int,
        is_typing: bool,
    ) -> bool:
        """Send typing notification to receiver."""
        try:
            if not await connection_manager.is_user_online(receiver_id):
                return False
            
            notification = {
                "type": "typing_notification",
                "sender_id": sender_id,
                "is_typing": is_typing,
                "timestamp": time.time(),
            }
            
            success = await connection_manager.send_personal_message(
                notification, 
                receiver_id
            )
            
            return success
            
        except Exception as e:
            logger.error(f"Error sending typing notification: {e}")
            return False

    async def send_delivery_confirmation(
        self,
        message_id: int,
        sender_id: int,
        status: str,
    ) -> bool:
        """Send delivery confirmation to sender."""
        try:
            if not await connection_manager.is_user_online(sender_id):
                return False
            
            confirmation = {
                "type": "delivery_confirmation",
                "message_id": message_id,
                "status": status,
                "timestamp": time.time(),
            }
            
            success = await connection_manager.send_personal_message(
                confirmation, 
                sender_id
            )
            
            return success
            
        except Exception as e:
            logger.error(f"Error sending delivery confirmation: {e}")
            return False

    async def send_read_confirmation(
        self,
        message_id: int,
        sender_id: int,
        receiver_id: int,
    ) -> bool:
        """Send read confirmation to sender."""
        try:
            if not await connection_manager.is_user_online(sender_id):
                return False
            
            confirmation = {
                "type": "read_confirmation",
                "message_id": message_id,
                "receiver_id": receiver_id,
                "timestamp": time.time(),
            }
            
            success = await connection_manager.send_personal_message(
                confirmation, 
                sender_id
            )
            
            return success
            
        except Exception as e:
            logger.error(f"Error sending read confirmation: {e}")
            return False

    async def send_user_status_notification(
        self,
        user_id: int,
        is_online: bool,
        exclude_user: Optional[int] = None,
    ) -> int:
        """Send user status notification to all connected users except excluded one."""
        try:
            online_users = await connection_manager.get_online_users()
            success_count = 0
            
            for connected_user_id in online_users:
                if connected_user_id == user_id or connected_user_id == exclude_user:
                    continue
                
                notification = {
                    "type": "user_status_notification",
                    "user_id": user_id,
                    "is_online": is_online,
                    "timestamp": time.time(),
                }
                
                success = await connection_manager.send_personal_message(
                    notification, 
                    connected_user_id
                )
                
                if success:
                    success_count += 1
            
            logger.info(f"User status notification sent to {success_count} users")
            return success_count
            
        except Exception as e:
            logger.error(f"Error sending user status notification: {e}")
            return 0

    async def send_system_notification(
        self,
        user_id: int,
        message: str,
        notification_type: str = "info",
    ) -> bool:
        """Send system notification to user."""
        try:
            if not await connection_manager.is_user_online(user_id):
                return False
            
            notification = {
                "type": "system_notification",
                "message": message,
                "notification_type": notification_type,
                "timestamp": time.time(),
            }
            
            success = await connection_manager.send_personal_message(
                notification, 
                user_id
            )
            
            return success
            
        except Exception as e:
            logger.error(f"Error sending system notification: {e}")
            return False

    async def broadcast_system_notification(
        self,
        message: str,
        notification_type: str = "info",
        exclude_users: Optional[List[int]] = None,
    ) -> int:
        """Broadcast system notification to all connected users."""
        try:
            online_users = await connection_manager.get_online_users()
            success_count = 0
            exclude_users = exclude_users or []
            
            for user_id in online_users:
                if user_id in exclude_users:
                    continue
                
                notification = {
                    "type": "system_notification",
                    "message": message,
                    "notification_type": notification_type,
                    "timestamp": time.time(),
                }
                
                success = await connection_manager.send_personal_message(
                    notification, 
                    user_id
                )
                
                if success:
                    success_count += 1
            
            logger.info(f"System notification broadcasted to {success_count} users")
            return success_count
            
        except Exception as e:
            logger.error(f"Error broadcasting system notification: {e}")
            return 0


# Global notification service instance
async def get_notification_service() -> NotificationService:
    """Get notification service instance."""
    async for db in get_db():
        return NotificationService(db)
