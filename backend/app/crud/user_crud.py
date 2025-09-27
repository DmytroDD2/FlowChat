"""User CRUD operations as functions."""

from typing import List, Optional, Tuple
from uuid import UUID
from datetime import datetime, timedelta

from sqlalchemy import and_, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from .base_crud import (
    get_by_id, get_by_field, get_by_fields, get_multi, create_record,
    update_record, delete_record, count_records, search_records, soft_delete
)


async def get_user_by_id(db: AsyncSession, user_id: int) -> Optional[User]:
    """Get user by ID."""
    return await get_by_id(db, User, user_id)


async def get_user_by_email(db: AsyncSession, email: str) -> Optional[User]:
    """Get user by email."""
    return await get_by_field(db, User, "email", email)


async def get_user_by_username(db: AsyncSession, username: str) -> Optional[User]:
    """Get user by username."""
    return await get_by_field(db, User, "username", username)


async def get_user_by_uuid(db: AsyncSession, user_uuid: UUID) -> Optional[User]:
    """Get user by UUID."""
    return await get_by_field(db, User, "uuid", user_uuid)


async def create_user(db: AsyncSession, user_data: dict) -> User:
    """Create a new user."""
    return await create_record(db, User, user_data)


async def update_user(
    db: AsyncSession, 
    user: User, 
    update_data: dict
) -> User:
    """Update a user."""
    return await update_record(db, user, update_data)


async def delete_user(
    db: AsyncSession, 
    user_id: int, 
    soft_delete_flag: bool = True
) -> Optional[User]:
    """Delete a user (soft delete by default)."""
    user = await get_user_by_id(db, user_id)
    if user:
        if soft_delete_flag:
            return await update_user(db, user, {"is_active": False})
        else:
            return await delete_record(db, User, user_id)
    return user


async def get_online_users(db: AsyncSession, limit: int = 100) -> List[User]:
    """Get online users."""
    return await get_by_fields(
        db, 
        User, 
        {"is_online": True, "is_active": True}, 
        limit=limit
    )


async def get_verified_users(db: AsyncSession, limit: int = 100) -> List[User]:
    """Get verified users."""
    return await get_by_fields(
        db, 
        User, 
        {"is_verified": True, "is_active": True}, 
        limit=limit
    )


async def search_users(
    db: AsyncSession,
    search_term: str,
    limit: int = 50,
    exclude_user_id: Optional[int] = None
) -> List[User]:
    """Search users by username, email, or name."""
    query = select(User).where(
        and_(
            or_(
                User.username.ilike(f"%{search_term}%"),
                User.email.ilike(f"%{search_term}%"),
                User.first_name.ilike(f"%{search_term}%"),
                User.last_name.ilike(f"%{search_term}%")
            ),
            User.is_active == True
        )
    )
    
    if exclude_user_id:
        query = query.where(User.id != exclude_user_id)
    
    query = query.limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def update_user_status(
    db: AsyncSession, 
    user_id: int, 
    is_online: bool
) -> Optional[User]:
    """Update user online status."""
    user = await get_user_by_id(db, user_id)
    if user:
        return await update_user(db, user, {"is_online": is_online})
    return None


async def update_last_seen(db: AsyncSession, user_id: int) -> Optional[User]:
    """Update user's last seen timestamp."""
    user = await get_user_by_id(db, user_id)
    if user:
        return await update_user(db, user, {"last_seen": datetime.utcnow()})
    return None


async def verify_user_email(db: AsyncSession, user_id: int) -> Optional[User]:
    """Verify user email."""
    user = await get_user_by_id(db, user_id)
    if user:
        return await update_user(db, user, {"is_verified": True})
    return None


async def deactivate_user(db: AsyncSession, user_id: int) -> Optional[User]:
    """Deactivate a user."""
    user = await get_user_by_id(db, user_id)
    if user:
        return await update_user(db, user, {"is_active": False})
    return None


async def count_users(db: AsyncSession) -> int:
    """Count total users."""
    return await count_records(db, User, {})


async def count_online_users(db: AsyncSession) -> int:
    """Count online users."""
    return await count_records(db, User, {"is_online": True, "is_active": True})


async def get_recent_users(db: AsyncSession, limit: int = 20) -> List[User]:
    """Get recently created users."""
    return await get_multi(
        db,
        User,
        skip=0,
        limit=limit,
        filters={"is_active": True},
        order_by="created_at",
        order_desc=True
    )


async def get_users_by_status(
    db: AsyncSession,
    is_active: bool,
    limit: int = 100
) -> List[User]:
    """Get users by active status."""
    return await get_by_fields(
        db, 
        User, 
        {"is_active": is_active}, 
        limit=limit
    )


async def get_user_stats(db: AsyncSession, user_id: int) -> dict:
    """Get user statistics."""
    user = await get_user_by_id(db, user_id)
    if not user:
        return {}
    
    return {
        "user_id": user_id,
        "is_online": user.is_online,
        "is_verified": user.is_verified,
        "last_seen": user.last_seen.isoformat() if user.last_seen else None,
        "created_at": user.created_at.isoformat() if user.created_at else None
    }


async def check_user_exists(db: AsyncSession, user_id: int) -> bool:
    """Check if user exists."""
    user = await get_user_by_id(db, user_id)
    return user is not None


async def get_users_paginated(
    db: AsyncSession,
    page: int = 1,
    per_page: int = 20,
    exclude_user_id: Optional[int] = None
) -> Tuple[List[User], int]:
    """Get users with pagination."""
    skip = (page - 1) * per_page
    
    filters = {"is_active": True}
    if exclude_user_id:
        # This would need a custom query to exclude specific user
        pass
    
    users = await get_multi(
        db,
        User,
        skip=skip,
        limit=per_page,
        filters=filters,
        order_by="created_at",
        order_desc=True
    )
    
    total = await count_records(db, User, filters)
    
    return users, total


async def bulk_update_user_status(
    db: AsyncSession, 
    user_ids: List[int], 
    is_online: bool
) -> List[User]:
    """Bulk update user online status."""
    updated_users = []
    
    for user_id in user_ids:
        user = await update_user_status(db, user_id, is_online)
        if user:
            updated_users.append(user)
    
    return updated_users


async def get_inactive_users(
    db: AsyncSession, 
    days_inactive: int = 30,
    limit: int = 100
) -> List[User]:
    """Get users inactive for specified days."""
    cutoff_date = datetime.utcnow() - timedelta(days=days_inactive)
    
    query = select(User).where(
        and_(
            User.is_active == True,
            User.last_seen < cutoff_date
        )
    ).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


# Authentication-related functions
async def create_auth_user(
    db: AsyncSession,
    email: str,
    username: str,
    password: str,
    first_name: Optional[str] = None,
    last_name: Optional[str] = None
) -> Optional[User]:
    """Create a new authenticated user."""
    
    # Hash the password
    import bcrypt
    import logging
    logger = logging.getLogger(__name__)
    logger.info(f"Password length: {len(password)}, bytes: {len(password.encode('utf-8'))}")
    
    # Ensure password is not longer than 72 bytes for bcrypt compatibility
    if len(password.encode('utf-8')) > 72:
        password = password[:72]
        logger.info(f"Password truncated to: {len(password)} bytes")
    
    hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    user_data = {
        "email": email,
        "username": username,
        "hashed_password": hashed_password,
        "first_name": first_name,
        "last_name": last_name,
        "is_active": True,
        "is_verified": False,
        "is_online": False
    }
    
    return await create_user(db, user_data)


async def increment_failed_login_attempts(db: AsyncSession, user: User) -> User:
    """Increment failed login attempts for a user."""
    new_attempts = user.failed_login_attempts + 1
    return await update_user(db, user, {"failed_login_attempts": new_attempts})


async def reset_failed_login_attempts(db: AsyncSession, user: User) -> User:
    """Reset failed login attempts for a user."""
    return await update_user(db, user, {"failed_login_attempts": 0})


async def logout_user(db: AsyncSession, user: User) -> User:
    """Logout a user (set offline)."""
    return await update_user(db, user, {"is_online": False})


async def update_user_password(db: AsyncSession, user: User, new_password: str) -> User:
    """Update user password."""
    
    # Hash the new password
    import bcrypt
    
    # Ensure password is not longer than 72 bytes for bcrypt compatibility
    if len(new_password.encode('utf-8')) > 72:
        new_password = new_password[:72]
    
    hashed_password = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    return await update_user(db, user, {"hashed_password": hashed_password})