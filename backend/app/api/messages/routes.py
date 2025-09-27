"""Message API routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.base import PaginatedResponse
from app.schemas.message import (
    MessageCreate,
    MessageList,
    MessageResponse,
    MessageSearchRequest,
    MessageStatus,
    MessageUpdate,
)
from app.schemas.message_edit_history import (
    MessageEditHistoryList,
    MessageEditHistoryResponse,
)
from app.services.message_service import MessageService

router = APIRouter(prefix="/messages", tags=["messages"])


@router.post("/", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def create_message(
    message_data: MessageCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Create a new message."""
    message_service = MessageService(db)
    
    # Check if receiver exists and is not the same as sender
    if message_data.receiver_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot send message to yourself"
        )
    
    message = await message_service.create_message(
        content=message_data.content,
        message_type=message_data.message_type,
        sender_id=current_user.id,
        receiver_id=message_data.receiver_id,
        file_url=message_data.file_url,
        file_name=message_data.file_name,
        file_size=message_data.file_size,
        mime_type=message_data.mime_type,
    )
    
    return MessageResponse.model_validate(message)


@router.get("/", response_model=MessageList)
async def get_messages(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    page: int = Query(1, ge=1, description="Page number"),
    size: int = Query(20, ge=1, le=100, description="Page size"),
    receiver_id: int = Query(..., description="Receiver user ID"),
) -> MessageList:
    """Get messages between current user and receiver."""
    message_service = MessageService(db)
    
    messages, total, pages = await message_service.get_messages_between_users(
        sender_id=current_user.id,
        receiver_id=receiver_id,
        page=page,
        size=size,
    )
    
    return MessageList(
        messages=[MessageResponse.model_validate(msg) for msg in messages],
        total=total,
        page=page,
        size=size,
        pages=pages,
        has_next=page < pages,
        has_prev=page > 1,
    )


@router.get("/search", response_model=MessageList)
async def search_messages(
    search_request: MessageSearchRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageList:
    """Search messages with filters."""
    message_service = MessageService(db)
    
    messages, total, pages = await message_service.search_messages(
        query=search_request.query,
        user_id=current_user.id,
        sender_id=search_request.sender_id,
        receiver_id=search_request.receiver_id,
        message_type=search_request.message_type,
        date_from=search_request.date_from,
        date_to=search_request.date_to,
        page=search_request.page,
        size=search_request.size,
    )
    
    return MessageList(
        messages=[MessageResponse.model_validate(msg) for msg in messages],
        total=total,
        page=search_request.page,
        size=search_request.size,
        pages=pages,
        has_next=search_request.page < pages,
        has_prev=search_request.page > 1,
    )


@router.get("/conversations", response_model=MessageList)
async def get_conversations(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(20, ge=1, le=100, description="Number of conversations to return"),
) -> MessageList:
    """Get list of conversations for the current user."""
    message_service = MessageService(db)
    
    # Get latest message from each conversation
    conversations = await message_service.get_conversations(
        user_id=current_user.id,
        limit=limit
    )
    
    # Convert to MessageResponse objects
    message_responses = [MessageResponse.model_validate(msg) for msg in conversations]
    
    return MessageList(
        messages=message_responses,
        total=len(message_responses),
        page=1,
        size=len(message_responses),
        pages=1,
        has_next=False,
        has_prev=False,
    )


@router.get("/{message_id}", response_model=MessageResponse)
async def get_message(
    message_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Get a specific message by ID."""
    message_service = MessageService(db)
    
    message = await message_service.get_message_by_id(message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
    
    # Check if user is sender or receiver
    if message.sender_id != current_user.id and message.receiver_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this message"
        )
    
    return MessageResponse.model_validate(message)


@router.put("/{message_id}", response_model=MessageResponse)
async def update_message(
    message_id: int,
    message_data: MessageUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Update a message (only by sender)."""
    message_service = MessageService(db)
    
    message = await message_service.get_message_by_id(message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
    
    # Check if user is the sender
    if message.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the sender can edit this message"
        )
    
    # Check if message is not deleted
    if message.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot edit deleted message"
        )
    
    updated_message = await message_service.update_message(
        message_id=message_id,
        content=message_data.content,
        editor_id=current_user.id,
        edit_reason=getattr(message_data, 'edit_reason', None),
        file_url=getattr(message_data, 'file_url', None),
        file_name=getattr(message_data, 'file_name', None),
        file_size=getattr(message_data, 'file_size', None),
        mime_type=getattr(message_data, 'mime_type', None),
        remove_files=getattr(message_data, 'remove_files', False),
    )
    
    return MessageResponse.model_validate(updated_message)


@router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_message(
    message_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Delete a message (soft delete)."""
    message_service = MessageService(db)
    
    message = await message_service.get_message_by_id(message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
    
    # Check if user is the sender
    if message.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the sender can delete this message"
        )
    
    # Check if message is not already deleted
    if message.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message is already deleted"
        )
    
    await message_service.delete_message(message_id, current_user.id, permanent=True)


@router.patch("/{message_id}/status", status_code=status.HTTP_200_OK)
async def update_message_status(
    message_id: int,
    status: MessageStatus,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, str]:
    """Update message status (delivered, read, etc.)."""
    message_service = MessageService(db)
    
    message = await message_service.get_message_by_id(message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
    
    # Check if user is the receiver
    if message.receiver_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the receiver can update message status"
        )
    
    await message_service.update_message_status(message_id, status)
    
    return {"message": "Message status updated successfully"}


@router.get("/unread/count", response_model=dict[str, int])
async def get_unread_count(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, int]:
    """Get count of unread messages for current user."""
    message_service = MessageService(db)
    
    count = await message_service.get_unread_count(current_user.id)
    
    return {"unread_count": count}


@router.get("/{message_id}/edit-history", response_model=MessageEditHistoryList)
async def get_message_edit_history(
    message_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    page: int = Query(1, ge=1, description="Page number"),
    size: int = Query(20, ge=1, le=100, description="Page size"),
) -> MessageEditHistoryList:
    """Get edit history for a message."""
    message_service = MessageService(db)
    
    # Check if message exists and user has access
    message = await message_service.get_message_by_id(message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
    
    # Check if user is sender or receiver
    if message.sender_id != current_user.id and message.receiver_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this message"
        )
    
    edit_history, total, pages = await message_service.get_message_edit_history(
        message_id=message_id,
        page=page,
        size=size,
    )
    
    return MessageEditHistoryList(
        edit_history=[MessageEditHistoryResponse.model_validate(history) for history in edit_history],
        total=total,
        page=page,
        size=size,
        pages=pages,
        has_next=page < pages,
        has_prev=page > 1,
    )


@router.get("/{message_id}/with-history", response_model=MessageResponse)
async def get_message_with_history(
    message_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    """Get a message with its edit history loaded."""
    message_service = MessageService(db)
    
    message = await message_service.get_message_with_edit_history(message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
    
    # Check if user is sender or receiver
    if message.sender_id != current_user.id and message.receiver_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this message"
        )
    
    return MessageResponse.model_validate(message)

