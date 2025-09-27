"""Message CRUD operations as functions."""

from typing import List, Optional, Tuple
from uuid import UUID
from datetime import datetime

from sqlalchemy import and_, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.message import Message, MessageStatus, MessageType
from .base_crud import (
    get_by_id, get_by_field, get_by_fields, get_multi, create_record,
    update_record, delete_record, count_records, search_records, soft_delete
)


async def get_message_by_id(db: AsyncSession, message_id: int) -> Optional[Message]:
    """Get message by ID."""
    from sqlalchemy.orm import selectinload
    from sqlalchemy import select
    
    query = select(Message).options(selectinload(Message.attachments)).where(Message.id == message_id)
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_message_by_uuid(db: AsyncSession, message_uuid: UUID) -> Optional[Message]:
    """Get message by UUID."""
    return await get_by_field(db, Message, "uuid", message_uuid)


async def create_message(db: AsyncSession, message_data: dict) -> Message:
    """Create a new message."""
    return await create_record(db, Message, message_data)


async def update_message(
    db: AsyncSession, 
    message: Message, 
    update_data: dict
) -> Message:
    """Update a message."""
    return await update_record(db, message, update_data)


async def delete_message(
    db: AsyncSession, 
    message_id: int, 
    soft_delete_flag: bool = True
) -> Optional[Message]:
    """Delete a message (soft delete by default)."""
    message = await get_message_by_id(db, message_id)
    if message:
        if soft_delete_flag:
            return await soft_delete(db, message, "is_deleted")
        else:
            return await delete_record(db, Message, message_id)
    return message


async def get_messages_by_sender(
    db: AsyncSession, 
    sender_id: int, 
    limit: int = 100
) -> List[Message]:
    """Get messages by sender ID."""
    return await get_by_fields(
        db, 
        Message, 
        {"sender_id": sender_id, "is_deleted": False}, 
        limit=limit
    )


async def get_messages_by_receiver(
    db: AsyncSession, 
    receiver_id: int, 
    limit: int = 100
) -> List[Message]:
    """Get messages by receiver ID."""
    return await get_by_fields(
        db, 
        Message, 
        {"receiver_id": receiver_id, "is_deleted": False}, 
        limit=limit
    )


async def get_conversation_messages(
    db: AsyncSession,
    user1_id: int,
    user2_id: int,
    limit: int = 50,
    offset: int = 0
) -> List[Message]:
    """Get messages between two users."""
    from sqlalchemy.orm import selectinload
    
    query = select(Message).options(selectinload(Message.attachments)).where(
        and_(
            or_(
                and_(Message.sender_id == user1_id, Message.receiver_id == user2_id),
                and_(Message.sender_id == user2_id, Message.receiver_id == user1_id)
            ),
            Message.is_deleted == False
        )
    ).order_by(Message.sent_at).offset(offset).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_messages_by_status(
    db: AsyncSession,
    status: MessageStatus,
    limit: int = 100
) -> List[Message]:
    """Get messages by status."""
    return await get_by_fields(
        db, 
        Message, 
        {"status": status, "is_deleted": False}, 
        limit=limit
    )


async def get_messages_by_type(
    db: AsyncSession,
    message_type: MessageType,
    limit: int = 100
) -> List[Message]:
    """Get messages by type."""
    return await get_by_fields(
        db, 
        Message, 
        {"message_type": message_type, "is_deleted": False}, 
        limit=limit
    )


async def search_messages(
    db: AsyncSession,
    search_term: str,
    user_id: Optional[int] = None,
    limit: int = 50
) -> List[Message]:
    """Search messages by content."""
    query = select(Message).where(
        and_(
            Message.content.ilike(f"%{search_term}%"),
            Message.is_deleted == False
        )
    )
    
    if user_id:
        query = query.where(
            or_(Message.sender_id == user_id, Message.receiver_id == user_id)
        )
    
    query = query.order_by(Message.sent_at).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_unread_count(db: AsyncSession, user_id: int) -> int:
    """Get count of unread messages for a user."""
    return await count_records(
        db,
        Message,
        {
            "receiver_id": user_id,
            "status": MessageStatus.SENT,
            "is_deleted": False
        }
    )


async def get_user_message_stats(db: AsyncSession, user_id: int) -> dict:
    """Get message statistics for a user."""
    # Total sent messages
    sent_count = await count_records(
        db, Message, {"sender_id": user_id, "is_deleted": False}
    )
    
    # Total received messages
    received_count = await count_records(
        db, Message, {"receiver_id": user_id, "is_deleted": False}
    )
    
    # Unread messages
    unread_count = await get_unread_count(db, user_id)
    
    return {
        "sent_count": sent_count,
        "received_count": received_count,
        "unread_count": unread_count
    }


async def mark_message_as_read(
    db: AsyncSession, 
    message_id: int
) -> Optional[Message]:
    """Mark a message as read."""
    message = await get_message_by_id(db, message_id)
    if message:
        return await update_message(db, message, {"status": MessageStatus.READ})
    return None


async def mark_messages_as_read(
    db: AsyncSession, 
    message_ids: List[int]
) -> List[Message]:
    """Mark multiple messages as read."""
    updated_messages = []
    
    for message_id in message_ids:
        message = await mark_message_as_read(db, message_id)
        if message:
            updated_messages.append(message)
    
    return updated_messages


async def get_recent_messages(
    db: AsyncSession,
    user_id: int,
    limit: int = 20
) -> List[Message]:
    """Get recent messages for a user."""
    query = select(Message).where(
        and_(
            or_(Message.sender_id == user_id, Message.receiver_id == user_id),
            Message.is_deleted == False
        )
    ).order_by(Message.sent_at).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_messages_with_files(
    db: AsyncSession, 
    limit: int = 100
) -> List[Message]:
    """Get messages that have file attachments."""
    query = select(Message).where(
        and_(
            Message.file_url.isnot(None),
            Message.is_deleted == False
        )
    ).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def count_messages_by_user(
    db: AsyncSession, 
    user_id: int
) -> Tuple[int, int]:
    """Count sent and received messages for a user."""
    sent_count = await count_records(
        db, Message, {"sender_id": user_id, "is_deleted": False}
    )
    received_count = await count_records(
        db, Message, {"receiver_id": user_id, "is_deleted": False}
    )
    
    return sent_count, received_count


async def get_conversation_unread_count(
    db: AsyncSession,
    user1_id: int,
    user2_id: int
) -> int:
    """Get unread message count in a conversation."""
    query = select(func.count(Message.id)).where(
        and_(
            Message.sender_id == user2_id,
            Message.receiver_id == user1_id,
            Message.status == MessageStatus.SENT,
            Message.is_deleted == False
        )
    )
    
    result = await db.execute(query)
    return result.scalar() or 0


async def mark_conversation_as_read(
    db: AsyncSession,
    receiver_id: int,
    sender_id: int
) -> List[Message]:
    """Mark all unread messages in a conversation as read."""
    query = select(Message).where(
        and_(
            Message.sender_id == sender_id,
            Message.receiver_id == receiver_id,
            Message.status == MessageStatus.SENT,
            Message.is_deleted == False
        )
    )
    
    result = await db.execute(query)
    messages = result.scalars().all()
    
    updated_messages = []
    for message in messages:
        updated_message = await update_message(
            db, message, {"status": MessageStatus.READ}
        )
        updated_messages.append(updated_message)
    
    return updated_messages


async def get_messages_paginated(
    db: AsyncSession,
    user_id: Optional[int] = None,
    conversation_user_id: Optional[int] = None,
    page: int = 1,
    per_page: int = 20
) -> Tuple[List[Message], int]:
    """Get messages with pagination."""
    skip = (page - 1) * per_page
    
    if conversation_user_id and user_id:
        # Get conversation messages
        messages = await get_conversation_messages(
            db, user_id, conversation_user_id, limit=per_page, offset=skip
        )
        total = await count_conversation_messages(db, user_id, conversation_user_id)
    elif user_id:
        # Get user messages
        messages = await get_recent_messages(db, user_id, limit=per_page)
        sent_count, received_count = await count_messages_by_user(db, user_id)
        total = sent_count + received_count
    else:
        # Get all messages
        messages = await get_multi(
            db,
            Message,
            skip=skip,
            limit=per_page,
            filters={"is_deleted": False},
            order_by="sent_at",
            order_desc=True
        )
        total = await count_records(db, Message, {"is_deleted": False})
    
    return messages, total


async def count_conversation_messages(
    db: AsyncSession,
    user1_id: int,
    user2_id: int
) -> int:
    """Count messages in a conversation."""
    query = select(func.count(Message.id)).where(
        and_(
            or_(
                and_(Message.sender_id == user1_id, Message.receiver_id == user2_id),
                and_(Message.sender_id == user2_id, Message.receiver_id == user1_id)
            ),
            Message.is_deleted == False
        )
    )
    
    result = await db.execute(query)
    return result.scalar() or 0


async def get_latest_messages_by_conversations(
    db: AsyncSession,
    user_id: int,
    limit: int = 10
) -> List[Message]:
    """Get latest message from each conversation for a user."""
    from sqlalchemy.orm import selectinload
    
    # This is a complex query that would need subqueries
    # For now, we'll implement a simpler version
    query = select(Message).options(selectinload(Message.attachments)).where(
        and_(
            or_(Message.sender_id == user_id, Message.receiver_id == user_id),
            Message.is_deleted == False
        )
    ).order_by(desc(Message.sent_at)).limit(limit * 3)  # Get more to filter unique conversations
    
    result = await db.execute(query)
    all_messages = result.scalars().all()
    
    # Filter to get unique conversations
    seen_conversations = set()
    unique_messages = []
    
    for message in all_messages:
        other_user_id = (
            message.receiver_id if message.sender_id == user_id 
            else message.sender_id
        )
        
        if other_user_id not in seen_conversations:
            seen_conversations.add(other_user_id)
            unique_messages.append(message)
            
            if len(unique_messages) >= limit:
                break
    
    return unique_messages


async def update_message_content(
    db: AsyncSession,
    message_id: int,
    new_content: str
) -> Optional[Message]:
    """Update message content and track edit history."""
    message = await get_message_by_id(db, message_id)
    if message:
        # Store edit history if needed
        return await update_message(db, message, {
            "content": new_content,
            "is_edited": True,
            "edited_at": datetime.utcnow()
        })
    return None
