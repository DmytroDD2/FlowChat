"""Message service for handling message business logic."""

from datetime import datetime
from typing import Optional, Tuple, List, Union
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.message import Message, MessageStatus, MessageType
from app.models.message_edit_history import MessageEditHistory
from app.models.file import File
from app.crud import (
    get_message_by_id, get_message_by_uuid, create_message, update_message,
    get_conversation_messages, mark_message_as_read, mark_messages_as_read,
    get_unread_count, search_messages, get_recent_messages,
    get_latest_messages_by_conversations, delete_message,
    get_user_message_stats, get_messages_with_files
)
from app.services.cache_service import cache_service, CacheKeys


class MessageService:
    """Business logic service for messages."""

    def __init__(self, db: AsyncSession) -> None:
        """Initialize message service."""
        self.db = db

    async def create_message(
        self,
        content: str,
        message_type: MessageType,
        sender_id: int,
        receiver_id: int,
        file_url: Optional[Union[str, List[str]]] = None,
        file_name: Optional[Union[str, List[str]]] = None,
        file_size: Optional[Union[int, List[int]]] = None,
        mime_type: Optional[Union[str, List[str]]] = None,
        attachments: Optional[list] = None,
    ) -> Message:
        """Create a new message with business logic."""
        
        # Only include file fields if they are single values (not arrays)
        message_data = {
            "content": content,
            "message_type": message_type,
            "sender_id": sender_id,
            "receiver_id": receiver_id,
            "status": MessageStatus.SENT,
        }
        
        # Add file fields only if they are single values
        if file_url and not isinstance(file_url, list):
            message_data["file_url"] = file_url
        if file_name and not isinstance(file_name, list):
            message_data["file_name"] = file_name
        if file_size and not isinstance(file_size, list):
            message_data["file_size"] = file_size
        if mime_type and not isinstance(mime_type, list):
            message_data["mime_type"] = mime_type
        
        message = await create_message(self.db, message_data)
        
        # Create attachments if provided
        if attachments:
            await self._create_message_attachments(message.id, attachments, sender_id)
        elif file_url and file_name and file_size and mime_type:
            # Handle both single values and arrays
            if isinstance(file_url, list):
                # Multiple files: store first file in message fields, all in attachments
                message.file_url = file_url[0] if file_url else None
                message.file_name = file_name[0] if file_name else None
                message.file_size = file_size[0] if file_size else None
                message.mime_type = mime_type[0] if mime_type else None
                
                # Convert list-based file data to attachment format
                attachment_list = self._convert_file_lists_to_attachments(
                    file_url, file_name, file_size, mime_type
                )
                await self._create_message_attachments(message.id, attachment_list, sender_id)
                
                # Update the message in database with the first file info
                await self.db.commit()
                await self.db.refresh(message)
            else:
                # Single file: store in message fields only
                message.file_url = file_url
                message.file_name = file_name
                message.file_size = file_size
                message.mime_type = mime_type
                await self.db.commit()
                await self.db.refresh(message)
        
        # Business logic: Invalidate related caches
        await self._invalidate_user_message_caches(sender_id, receiver_id)
        
        return message

    async def get_messages_between_users(
        self,
        sender_id: int,
        receiver_id: int,
        page: int = 1,
        size: int = 20,
    ) -> Tuple[list[Message], int, int]:
        """Get messages between two users with pagination and caching."""
        # Try to get from cache first
        cache_key = CacheKeys.user_messages(sender_id, receiver_id, page, size)
        cached_result = await cache_service.get(cache_key)
        if cached_result:
            # Convert cached data back to Message objects
            messages_data = cached_result.get('messages', [])
            total = cached_result.get('total', 0)
            pages = cached_result.get('pages', 0)
            
            # Reconstruct Message objects from cached data
            messages = []
            for msg_data in messages_data:
                message = Message(**msg_data)
                messages.append(message)
            
            return messages, total, pages
        
        # Use CRUD layer to get messages
        offset = (page - 1) * size
        messages = await get_conversation_messages(
            self.db, sender_id, receiver_id, limit=size, offset=offset
        )
        
        # Get total count using CRUD
        from app.crud import count_messages_by_user
        sent_count, received_count = await count_messages_by_user(self.db, sender_id)
        total = sent_count + received_count
        
        # Calculate pages
        pages = (total + size - 1) // size if total > 0 else 1
        
        # Cache the result
        cache_data = {
            'messages': [self._message_to_dict(msg) for msg in messages],
            'total': total,
            'pages': pages
        }
        await cache_service.set(cache_key, cache_data, expire=300)  # 5 minutes
        
        return messages, total, pages

    async def get_message_by_id(self, message_id: int) -> Optional[Message]:
        """Get message by ID with business logic."""
        return await get_message_by_id(self.db, message_id)

    async def get_message_by_uuid(self, message_uuid: UUID) -> Optional[Message]:
        """Get message by UUID."""
        return await get_message_by_uuid(self.db, message_uuid)

    async def update_message(
        self,
        message_id: int,
        content: str,
        editor_id: int,
        edit_reason: Optional[str] = None,
        file_url: Optional[Union[str, List[str]]] = None,
        file_name: Optional[Union[str, List[str]]] = None,
        file_size: Optional[Union[int, List[int]]] = None,
        mime_type: Optional[Union[str, List[str]]] = None,
        remove_files: bool = False,
    ) -> Optional[Message]:
        """Update a message with edit history tracking and file attachment support."""
        message = await get_message_by_id(self.db, message_id)
        if not message:
            return None
        
        # Store previous state for edit history
        previous_content = message.content
        previous_file_url = message.file_url
        previous_file_name = message.file_name
        
        # Business logic: Create edit history record
        edit_history = MessageEditHistory(
            message_id=message_id,
            previous_content=previous_content,
            new_content=content,
            edit_reason=edit_reason,
            edited_at=datetime.utcnow()
        )
        
        self.db.add(edit_history)
        
        # Prepare update data
        update_data = {
            "content": content,
            "edited_at": datetime.utcnow(),
            "is_edited": True
        }
        
        # Handle file attachment updates
        if remove_files:
            # Remove all file attachments
            update_data.update({
                "file_url": None,
                "file_name": None,
                "file_size": None,
                "mime_type": None
            })
        elif file_url is not None:
            # Update file attachments and set message type based on file type
            update_data.update({
                "file_url": file_url,
                "file_name": file_name,
                "file_size": file_size,
                "mime_type": mime_type
            })
            
            # Set message type based on file MIME type
            if mime_type:
                if mime_type.startswith('image/'):
                    update_data["message_type"] = "image"
                elif mime_type.startswith('video/'):
                    update_data["message_type"] = "video"
                elif mime_type.startswith('audio/'):
                    update_data["message_type"] = "audio"
                else:
                    update_data["message_type"] = "file"
        
        updated_message = await update_message(self.db, message, update_data)
        
        # Business logic: Invalidate caches
        await self._invalidate_user_message_caches(message.sender_id, message.receiver_id)
        
        await self.db.commit()
        return updated_message

    async def delete_message(
        self,
        message_id: int,
        user_id: int,
        permanent: bool = False,
    ) -> Optional[Message]:
        """Delete a message with authorization check and file cleanup."""
        message = await get_message_by_id(self.db, message_id)
        if not message:
            return None
        
        # Business logic: Authorization check
        if message.sender_id != user_id:
            raise PermissionError("You can only delete your own messages")
        
        # Clean up file attachments before deleting the message
        if permanent:
            import os
            import logging
            logger = logging.getLogger(__name__)
            
            # Clean up new file attachments (File model)
            if message.attachments:
                from app.services.file_service import FileService
                file_service = FileService()
                
                for attachment in message.attachments:
                    try:
                        await file_service.delete_file(
                            file_uuid=attachment.uuid, 
                            permanent=True, 
                            db=self.db
                        )
                    except Exception as e:
                        # Log the error but continue with message deletion
                        logger.warning(f"Failed to delete file {attachment.uuid} during message deletion: {e}")
            
            # Clean up legacy file fields (file_url, file_name, etc.)
            if message.file_url:
                try:
                    # Handle both single file and multiple files
                    file_urls = message.file_url if isinstance(message.file_url, list) else [message.file_url]
                    
                    for file_url in file_urls:
                        if file_url:
                            # Handle different URL formats
                            if file_url.startswith('/uploads/'):
                                # URL like /uploads/image/file.png
                                full_path = file_url.lstrip('/')
                            elif file_url.startswith('uploads/'):
                                # Direct path like uploads/image/file.png
                                full_path = file_url
                            elif file_url.startswith('/'):
                                # URL like /image/file.png
                                full_path = os.path.join('uploads', file_url.lstrip('/'))
                            else:
                                # Assume it's a filename like image/file.png
                                full_path = os.path.join('uploads', file_url)
                            
                            if os.path.exists(full_path):
                                os.remove(full_path)
                                logger.info(f"Deleted legacy file: {full_path}")
                            else:
                                logger.warning(f"Legacy file not found: {full_path}")
                except Exception as e:
                    # Log the error but continue with message deletion
                    logger.warning(f"Failed to delete legacy file during message deletion: {e}")
        
        # Use CRUD layer for deletion
        deleted_message = await delete_message(self.db, message_id, soft_delete_flag=not permanent)
        
        # Business logic: Invalidate caches
        await self._invalidate_user_message_caches(message.sender_id, message.receiver_id)
        
        return deleted_message

    async def update_message_status(self, message_id: int, status: MessageStatus) -> Optional[Message]:
        """Update message status."""
        message = await get_message_by_id(self.db, message_id)
        if not message:
            return None
        
        # Update the message status
        message.status = status
        await self.db.commit()
        await self.db.refresh(message)
        
        # Business logic: Invalidate caches
        await self._invalidate_user_message_caches(message.sender_id, message.receiver_id)
        
        return message

    async def mark_message_as_read(self, message_id: int, user_id: int) -> Optional[Message]:
        """Mark a message as read with authorization check."""
        message = await get_message_by_id(self.db, message_id)
        if not message:
            return None
        
        # Business logic: Authorization check
        if message.receiver_id != user_id:
            raise PermissionError("You can only mark messages sent to you as read")
        
        # Use CRUD layer to mark as read
        return await mark_message_as_read(self.db, message_id)

    async def mark_messages_as_read(self, message_ids: list[int], user_id: int) -> list[Message]:
        """Mark multiple messages as read."""
        # Business logic: Filter messages that belong to the user
        user_messages = []
        for msg_id in message_ids:
            message = await get_message_by_id(self.db, msg_id)
            if message and message.receiver_id == user_id:
                user_messages.append(message)
        
        # Use CRUD layer to mark as read
        return await mark_messages_as_read(self.db, [msg.id for msg in user_messages])

    async def search_messages(
        self,
        query: str,
        user_id: int,
        sender_id: Optional[int] = None,
        receiver_id: Optional[int] = None,
        message_type: Optional[MessageType] = None,
        date_from: Optional[datetime] = None,
        date_to: Optional[datetime] = None,
        page: int = 1,
        size: int = 20,
    ) -> Tuple[list[Message], int, int]:
        """Search messages with pagination and filters."""
        offset = (page - 1) * size
        
        # Use CRUD layer for search with filters
        messages = await search_messages(
            self.db, 
            query, 
            user_id=user_id,
            sender_id=sender_id,
            receiver_id=receiver_id,
            message_type=message_type,
            date_from=date_from,
            date_to=date_to,
            limit=size,
            offset=offset
        )
        
        # Get total count for pagination
        total = len(messages)
        pages = (total + size - 1) // size if total > 0 else 1
        
        return messages, total, pages

    async def get_unread_count(self, user_id: int) -> int:
        """Get unread message count for a user."""
        return await get_unread_count(self.db, user_id)

    async def get_message_statistics(self, user_id: int) -> dict:
        """Get message statistics for a user."""
        return await get_user_message_stats(self.db, user_id)

    async def get_recent_messages(self, user_id: int, limit: int = 20) -> list[Message]:
        """Get recent messages for a user."""
        return await get_recent_messages(self.db, user_id, limit)

    async def get_messages_with_files(self, limit: int = 100) -> list[Message]:
        """Get messages that have file attachments."""
        return await get_messages_with_files(self.db, limit)

    # Private helper methods for business logic

    async def _invalidate_user_message_caches(self, sender_id: int, receiver_id: int) -> None:
        """Invalidate message-related caches for users."""
        # Invalidate various cache keys that might be affected
        cache_keys_to_invalidate = [
            CacheKeys.user_messages(sender_id, receiver_id, 1, 20),
            CacheKeys.user_messages(receiver_id, sender_id, 1, 20),
            f"user_{sender_id}_message_stats",
            f"user_{receiver_id}_message_stats",
            f"user_{sender_id}_unread_count",
            f"user_{receiver_id}_unread_count",
        ]
        
        for cache_key in cache_keys_to_invalidate:
            await cache_service.delete(cache_key)

    def _message_to_dict(self, message: Message) -> dict:
        """Convert Message object to dictionary for caching."""
        return {
            'id': message.id,
            'content': message.content,
            'message_type': message.message_type.value if message.message_type else None,
            'sender_id': message.sender_id,
            'receiver_id': message.receiver_id,
            'status': message.status.value if message.status else None,
            'file_url': message.file_url,
            'file_name': message.file_name,
            'file_size': message.file_size,
            'mime_type': message.mime_type,
            'sent_at': message.sent_at.isoformat() if message.sent_at else None,
            'read_at': message.read_at.isoformat() if message.read_at else None,
            'edited_at': message.edited_at.isoformat() if message.edited_at else None,
            'is_edited': message.is_edited,
            'is_deleted': message.is_deleted,
        }

    async def get_conversations(
        self,
        user_id: int,
        limit: int = 20
    ) -> list[Message]:
        """Get latest message from each conversation for a user."""
        return await get_latest_messages_by_conversations(
            self.db, user_id, limit
        )

    async def get_message_edit_history(
        self,
        message_id: int,
        page: int = 1,
        size: int = 20,
    ) -> Tuple[list[MessageEditHistory], int, int]:
        """Get edit history for a message with pagination."""
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload
        
        # Query edit history directly
        offset = (page - 1) * size
        stmt = (
            select(MessageEditHistory)
            .where(MessageEditHistory.message_id == message_id)
            .order_by(MessageEditHistory.edited_at.desc())
            .offset(offset)
            .limit(size)
        )
        
        result = await self.db.execute(stmt)
        edit_history = result.scalars().all()
        
        # Get total count
        count_stmt = select(MessageEditHistory).where(MessageEditHistory.message_id == message_id)
        count_result = await self.db.execute(count_stmt)
        total = len(count_result.scalars().all())
        pages = (total + size - 1) // size if total > 0 else 1
        
        return list(edit_history), total, pages

    async def get_message_with_edit_history(self, message_id: int) -> Optional[Message]:
        """Get a message with its edit history loaded."""
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload
        
        # Query message with edit history
        stmt = (
            select(Message)
            .options(selectinload(Message.edit_history))
            .where(Message.id == message_id)
        )
        
        result = await self.db.execute(stmt)
        message = result.scalar_one_or_none()
        
        return message

    def _convert_file_lists_to_attachments(
        self, 
        file_url: Union[str, List[str]], 
        file_name: Union[str, List[str]], 
        file_size: Union[int, List[int]], 
        mime_type: Union[str, List[str]]
    ) -> List[dict]:
        """Convert file data to attachment format, handling both single values and lists."""
        attachments = []
        
        # Convert single values to lists for uniform processing
        if isinstance(file_url, str):
            file_url = [file_url]
        if isinstance(file_name, str):
            file_name = [file_name]
        if isinstance(file_size, int):
            file_size = [file_size]
        if isinstance(mime_type, str):
            mime_type = [mime_type]
        
        # Create attachments from lists
        for i in range(len(file_url)):
            attachment = {
                "file_url": file_url[i],
                "file_name": file_name[i],
                "file_size": file_size[i],
                "mime_type": mime_type[i]
            }
            attachments.append(attachment)
        return attachments

    async def _create_message_attachments(self, message_id: int, attachments: list, uploaded_by: int) -> None:
        """Create message attachments for a message."""
        from sqlalchemy import insert
        
        # Prepare attachment data
        attachment_data = []
        for attachment in attachments:
            attachment_data.append({
                "message_id": message_id,
                "original_name": attachment.get("file_name"),  # Use file_name as original_name
                "file_name": attachment.get("file_name"),
                "file_path": attachment.get("file_url"),  # Use file_url as file_path
                "file_size": attachment.get("file_size"),
                "mime_type": attachment.get("mime_type"),
                "file_type": "other",  # Default file type
                "status": "ready",  # Default status
                "uploaded_by": uploaded_by,  # Use the provided user ID
            })
        
        # Bulk insert attachments
        if attachment_data:
            stmt = insert(File).values(attachment_data)
            await self.db.execute(stmt)
            await self.db.commit()