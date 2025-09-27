"""WebSocket message handler for real-time messaging."""

import json
import logging
import time
from typing import Dict, Any
from uuid import UUID

from fastapi import WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_db
from app.models.message import MessageStatus, MessageType
from app.schemas.message import MessageCreate, TypingIndicator
from app.services.message_service import MessageService
from .connection_manager import connection_manager

logger = logging.getLogger(__name__)


class MessageHandler:
    """Handles WebSocket message processing for real-time messaging."""

    def __init__(self, db: AsyncSession) -> None:
        """Initialize message handler."""
        self.db = db
        self.message_service = MessageService(db)

    async def handle_message(
        self, 
        websocket: WebSocket, 
        user_id: int, 
        connection_id: UUID, 
        message_data: Dict[str, Any]
    ) -> None:
        """Handle incoming WebSocket message."""
        message_type = message_data.get("type")
        
        try:
            if message_type == "send_message":
                await self._handle_send_message(user_id, message_data)
            elif message_type == "typing_indicator":
                await self._handle_typing_indicator(user_id, message_data)
            elif message_type == "mark_as_read":
                await self._handle_mark_as_read(user_id, message_data)
            elif message_type == "get_online_users":
                await self._handle_get_online_users(user_id)
            elif message_type == "ping":
                await self._handle_ping(user_id, connection_id)
            else:
                await self._send_error(websocket, f"Unknown message type: {message_type}")
        
        except Exception as e:
            logger.error(f"Error handling message: {e}")
            await self._send_error(websocket, f"Error processing message: {str(e)}")

    async def _handle_send_message(self, user_id: int, message_data: Dict[str, Any]) -> None:
        """Handle send message request."""
        logger.info(f"🌐 [WEBSOCKET_MSG] Handling send message request", {
            "user_id": user_id,
            "message_data_keys": list(message_data.keys()),
            "content_preview": message_data.get("content", "")[:50] + ("..." if len(message_data.get("content", "")) > 50 else ""),
            "has_file_data": any(key in message_data for key in ["file_url", "file_name", "file_size", "mime_type"])
        })
        
        try:
            # Extract message data
            message_id = message_data.get("message_id")  # Unique message ID from frontend
            content = message_data.get("content", "").strip()
            receiver_id = message_data.get("receiver_id")
            message_type = message_data.get("message_type", "text")
            file_url = message_data.get("file_url")
            file_name = message_data.get("file_name")
            file_size = message_data.get("file_size")
            mime_type = message_data.get("mime_type")
            attachments = message_data.get("attachments", [])
            
            # Check for recent duplicate messages to prevent rapid-fire duplicates
            from sqlalchemy import text
            recent_duplicate = await self.db.execute(text("""
                SELECT id FROM messages 
                WHERE sender_id = :sender_id 
                AND receiver_id = :receiver_id 
                AND content = :content 
                AND sent_at > NOW() - INTERVAL '5 seconds'
                LIMIT 1
            """), {
                "sender_id": user_id,
                "receiver_id": receiver_id,
                "content": content
            })
            
            if recent_duplicate.fetchone():
                logger.warning(f"🚫 Duplicate message prevented: same content sent within 5 seconds")
                return
            
            if not content and not file_url:
                raise ValueError("Message content or file is required")
            
            if not receiver_id:
                raise ValueError("Receiver ID is required")
            
            # Validate message type
            try:
                msg_type = MessageType(message_type)
            except ValueError as e:
                raise ValueError(f"Invalid message type: {message_type}")
            
            # Create message in database
            message = await self.message_service.create_message(
                content=content,
                message_type=msg_type,
                sender_id=user_id,
                receiver_id=receiver_id,
                file_url=file_url,
                file_name=file_name,
                file_size=file_size,
                mime_type=mime_type,
                attachments=attachments,
            )
            
            
            # Get attachments for the message
            attachments_data = []
            if attachments:
                # Use the attachments from the request
                attachments_data = attachments
            else:
                # Load attachments from database
                from app.crud.file_crud import get_files_by_message_id
                attachment_files = await get_files_by_message_id(self.db, message.id)
                attachments_data = [
                    {
                        "file_url": file.file_path,
                        "file_name": file.file_name,
                        "file_size": file.file_size,
                        "mime_type": file.mime_type
                    }
                    for file in attachment_files
                ]
            
            # Prepare message for broadcasting
            message_response = {
                "type": "new_message",
                "message": {
                    "id": message.id,
                    "content": message.content,
                    "message_type": message.message_type.value,
                    "file_url": message.file_url,
                    "file_name": message.file_name,
                    "file_size": message.file_size,
                    "mime_type": message.mime_type,
                    "attachments": attachments_data,  # Include all attachments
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
                message_response, 
                user_id, 
                receiver_id
            )
            # Mark as delivered if receiver is online
            if await connection_manager.is_user_online(receiver_id):
                await self.message_service.update_message_status(
                    message.id, 
                    MessageStatus.DELIVERED
                )
                
                # Send delivery confirmation to sender
                delivery_response = {
                    "type": "message_delivered",
                    "message_id": message.id,
                    "status": "delivered"
                }
                await connection_manager.send_personal_message(
                    delivery_response, 
                    user_id
                )
            
        except Exception as e:
            logger.error(f"Error sending message: {e}")
            raise

    async def _handle_typing_indicator(
        self, 
        user_id: int, 
        message_data: Dict[str, Any]
    ) -> None:
        """Handle typing indicator."""
        try:
            receiver_id = message_data.get("receiver_id")
            is_typing = message_data.get("is_typing", False)
            
            if not receiver_id:
                raise ValueError("Receiver ID is required")
            
            # Send typing indicator to receiver
            await connection_manager.send_typing_indicator(
                user_id, 
                receiver_id, 
                is_typing
            )
            
        except Exception as e:
            logger.error(f"Error handling typing indicator: {e}")
            raise

    async def _handle_mark_as_read(self, user_id: int, message_data: Dict[str, Any]) -> None:
        """Handle mark messages as read."""
        try:
            sender_id = message_data.get("sender_id")
            
            if not sender_id:
                raise ValueError("Sender ID is required")
            
            # Mark all messages from sender as read
            count = await self.message_service.mark_messages_as_read(user_id, sender_id)
            
            # Send read confirmation to sender
            read_response = {
                "type": "messages_read",
                "receiver_id": user_id,
                "sender_id": sender_id,
                "count": count
            }
            
            await connection_manager.send_personal_message(read_response, sender_id)
            
        except Exception as e:
            logger.error(f"Error marking messages as read: {e}")
            raise

    async def _handle_get_online_users(self, user_id: int) -> None:
        """Handle get online users request."""
        try:
            online_users = await connection_manager.get_online_users()
            
            response = {
                "type": "online_users",
                "users": online_users
            }
            
            await connection_manager.send_personal_message(response, user_id)
            
        except Exception as e:
            logger.error(f"Error getting online users: {e}")
            raise

    async def _handle_ping(self, user_id: int, connection_id: UUID) -> None:
        """Handle ping message."""
        pong_response = {
            "type": "pong",
            "timestamp": time.time()
        }
        
        await connection_manager.send_personal_message(
            pong_response, 
            user_id, 
            connection_id
        )

    async def _send_error(self, websocket: WebSocket, error_message: str) -> None:
        """Send error message to WebSocket."""
        try:
            error_response = {
                "type": "error",
                "message": error_message
            }
            await websocket.send_text(json.dumps(error_response))
        except Exception as e:
            logger.error(f"Error sending error message: {e}")


async def process_websocket_message(
    websocket: WebSocket, 
    user_id: int, 
    connection_id: UUID, 
    message_data: Dict[str, Any]
) -> None:
    """Process WebSocket message with database session."""
    async for db in get_db():
        handler = MessageHandler(db)
        await handler.handle_message(websocket, user_id, connection_id, message_data)
        break
