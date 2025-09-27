"""User management API routes - Simplified for core messaging functionality."""

import logging
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_db
from app.models.user import User
from app.schemas.user import UserResponse, UserUpdate
from app.schemas.base import BaseResponse, PaginatedResponse
from app.services.user_service import UserService
from app.api.auth.dependencies import get_current_user, get_current_active_user
from app.crud.user_crud import get_user_by_id
from app.services.file_service import FileService
from fastapi import UploadFile, File

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(
    current_user: User = Depends(get_current_user)
) -> UserResponse:
    """Get current user's profile."""
    return current_user


@router.put("/me", response_model=UserResponse)
async def update_current_user_profile(
    user_update: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> UserResponse:
    """Update current user's profile."""
    try:
        # Create UserService instance
        user_service = UserService()
        
        # Update user profile
        updated_user = await user_service.update_user_profile(
            db=db,
            user=current_user,
            user_update=user_update
        )
        
        if not updated_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to update user profile"
            )
        
        return updated_user
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating user profile: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during profile update"
        )


@router.delete("/me", response_model=BaseResponse)
async def delete_current_user(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> BaseResponse:
    """Delete current user's account."""
    try:
        # Create UserService instance
        user_service = UserService()
        
        # Soft delete user (set inactive)
        success = await user_service.deactivate_user(db, current_user)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete user account"
            )
        
        return BaseResponse(
            success=True,
            message="User account deleted successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting user account: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during account deletion"
        )


@router.get("/search", response_model=PaginatedResponse[UserResponse])
async def search_users(
    query: str = Query(..., min_length=1, description="Search query"),
    page: int = Query(1, ge=1, description="Page number"),
    size: int = Query(10, ge=1, le=50, description="Page size"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
) -> PaginatedResponse[UserResponse]:
    """Search for users by username or email."""
    try:
        # Create UserService instance
        user_service = UserService()
        
        # Search users
        result = await user_service.search_users(
            db=db,
            query=query,
            page=page,
            size=size,
            exclude_user_id=current_user.id
        )
        
        return result
        
    except Exception as e:
        logger.error(f"Error searching users: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during user search"
        )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user_by_id_endpoint(
    user_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
) -> UserResponse:
    """Get user by ID."""
    try:
        # Get user directly using CRUD function
        user = await get_user_by_id(db, user_id)
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        # Don't return sensitive information for other users
        if user.id != current_user.id:
            # Return limited profile for other users
            return UserResponse(
                id=user.id,
                email=user.email,
                username=user.username,
                first_name=user.first_name,
                last_name=user.last_name,
                bio=user.bio,
                avatar_url=user.avatar_url,
                is_active=user.is_active,
                is_verified=user.is_verified,
                is_online=user.is_online,
                last_seen=user.last_seen,
                created_at=user.created_at,
                updated_at=user.updated_at
            )
        
        return user
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting user by ID {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during user retrieval"
        )


@router.get("/username/{username}", response_model=UserResponse)
async def get_user_by_username(
    username: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
) -> UserResponse:
    """Get user by username."""
    try:
        # Create UserService instance
        user_service = UserService()
        
        user = await user_service.get_user_by_username(db, username)
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        # Don't return sensitive information for other users
        if user.id != current_user.id:
            # Return limited profile for other users
            return UserResponse(
                id=user.id,
                email=user.email,
                username=user.username,
                first_name=user.first_name,
                last_name=user.last_name,
                bio=user.bio,
                avatar_url=user.avatar_url,
                is_active=user.is_active,
                is_verified=user.is_verified,
                is_online=user.is_online,
                last_seen=user.last_seen,
                created_at=user.created_at,
                updated_at=user.updated_at
            )
        
        return user
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting user by username {username}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during user retrieval"
        )


@router.post("/me/avatar", response_model=BaseResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> BaseResponse:
    """Upload user avatar."""
    try:
        # Validate file type
        if not file.content_type or not file.content_type.startswith('image/'):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only image files are allowed for avatars"
            )
        
        # Validate file size (max 5MB)
        max_size = 5 * 1024 * 1024  # 5MB
        if file.size and file.size > max_size:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File size must be less than 5MB"
            )
        
        # Read file content
        file_content = await file.read()
        
        # Upload the new file
        file_service = FileService()
        uploaded_file = await file_service.upload_file(
            file_content=file_content,
            original_name=file.filename,
            mime_type=file.content_type,
            uploaded_by=current_user.id,
            is_public=False,
            db=db
        )
        
        if not uploaded_file:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to upload avatar"
            )
        
        # Clean up old avatars and update user profile
        await _cleanup_user_avatars(current_user.id, uploaded_file.uuid, db)
        
        # Generate relative URL for serving
        import os
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))  # Go up to backend directory
        relative_path = os.path.relpath(uploaded_file.file_path, base_dir)
        
        # Update user's avatar_url
        user_service = UserService()
        user_update = UserUpdate(avatar_url=relative_path)
        await user_service.update_user_profile(db, current_user, user_update)
        
        return BaseResponse(
            success=True,
            message="Avatar uploaded successfully",
            data={"avatar_url": f"/{relative_path}"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error uploading avatar: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during avatar upload"
        )


@router.delete("/me/avatar", response_model=BaseResponse)
async def delete_avatar(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> BaseResponse:
    """Delete user avatar."""
    try:
        # Remove avatar file from disk only if user has an avatar
        if current_user.avatar_url:
            try:
                file_service = FileService()
                previous_file = await file_service.get_file_by_path(current_user.avatar_url, db)
                if previous_file:
                    logger.info(f"Deleting avatar file: {current_user.avatar_url}")
                    await file_service.delete_file(previous_file.uuid, permanent=True, db=db)
                else:
                    logger.warning(f"Avatar file not found: {current_user.avatar_url}")
            except Exception as e:
                logger.warning(f"Failed to delete avatar file: {e}")
                # Continue with URL removal even if file deletion fails
        else:
            logger.info("No avatar to delete")
        
        # Remove avatar URL
        current_user.avatar_url = None
        await db.commit()
        
        return BaseResponse(
            success=True,
            message="Avatar deleted successfully"
        )
        
    except Exception as e:
        logger.error(f"Error deleting avatar: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during avatar deletion"
        )


async def _cleanup_user_avatars(user_id: int, keep_uuid: UUID, db: AsyncSession) -> None:
    """Clean up all avatar files for a user except the one to keep."""
    try:
        file_service = FileService()
        existing_avatars = await file_service.get_user_avatar_files(user_id, db)
        
        for avatar_file in existing_avatars:
            if avatar_file.uuid != keep_uuid:
                try:
                    await file_service.delete_file(avatar_file.uuid, permanent=True, db=db)
                except Exception as e:
                    logger.warning(f"Failed to delete avatar {avatar_file.uuid}: {e}")
                    
    except Exception as e:
        logger.warning(f"Failed to cleanup user avatars: {e}")