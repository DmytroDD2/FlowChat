"""User service for user management operations."""

import logging
from typing import Dict, List, Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_, and_

from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate, UserResponse
from app.schemas.base import PaginatedResponse
from app.crud import (
    get_user_by_id, get_user_by_email, get_user_by_username,
    create_user, update_user, search_users, get_online_users,
    update_user_status, update_last_seen
)
from app.crud.base_crud import get_by_id
from app.models.user import User

logger = logging.getLogger(__name__)


class UserService:
    """Service for user management operations."""

    def __init__(self):
        """Initialize user service."""
        pass

    async def create_user(
        self, 
        db: AsyncSession, 
        user_in: UserCreate
    ) -> Optional[User]:
        """Create a new user."""
        try:
            # Check if user already exists
            existing_user = await self.get_user_by_email(db, user_in.email)
            if existing_user:
                logger.warning(f"User with email {user_in.email} already exists")
                return None
            
            existing_username = await self.get_user_by_username(db, user_in.username)
            if existing_username:
                logger.warning(f"User with username {user_in.username} already exists")
                return None
            
            # Create user data
            user_data = user_in.dict(exclude={"password"})
            user_data["hashed_password"] = self._hash_password(user_in.password)
            
            # Create user
            user = await self.create(db, obj_in=user_data)
            
            logger.info(f"User created successfully: {user.email}")
            return user
            
        except Exception as e:
            logger.error(f"Error creating user {user_in.email}: {e}")
            await db.rollback()
            return None

    async def update_user(
        self, 
        db: AsyncSession, 
        user_id: int, 
        user_in: UserUpdate
    ) -> Optional[User]:
        """Update user information."""
        try:
            user = await self.get(db, user_id)
            if not user:
                logger.warning(f"User with ID {user_id} not found")
                return None
            
            # Update user data
            update_data = user_in.dict(exclude_unset=True)
            updated_user = await self.update(db, db_obj=user, obj_in=update_data)
            
            logger.info(f"User updated successfully: {updated_user.email}")
            return updated_user
            
        except Exception as e:
            logger.error(f"Error updating user {user_id}: {e}")
            await db.rollback()
            return None

    async def get_user_by_email(self, db: AsyncSession, email: str) -> Optional[User]:
        """Get user by email address."""
        try:
            result = await db.execute(
                select(User).where(User.email == email)
            )
            return result.scalar_one_or_none()
        except Exception as e:
            logger.error(f"Error getting user by email {email}: {e}")
            return None

    async def get_user_by_username(self, db: AsyncSession, username: str) -> Optional[User]:
        """Get user by username."""
        try:
            result = await db.execute(
                select(User).where(User.username == username)
            )
            return result.scalar_one_or_none()
        except Exception as e:
            logger.error(f"Error getting user by username {username}: {e}")
            return None

    async def search_users(
        self, 
        db: AsyncSession, 
        search_term: str, 
        skip: int = 0, 
        limit: int = 20
    ) -> List[User]:
        """Search users by name, username, or email."""
        try:
            search_fields = ["first_name", "last_name", "username", "email"]
            users = await self.search(
                db, 
                search_term=search_term, 
                search_fields=search_fields,
                skip=skip,
                limit=limit
            )
            
            # Filter out inactive users
            active_users = [user for user in users if user.is_active]
            
            logger.info(f"Found {len(active_users)} users for search term: {search_term}")
            return active_users
            
        except Exception as e:
            logger.error(f"Error searching users with term {search_term}: {e}")
            return []

    async def get_online_users(
        self, 
        db: AsyncSession, 
        skip: int = 0, 
        limit: int = 100
    ) -> List[User]:
        """Get online users."""
        try:
            filters = {"is_online": True, "is_active": True}
            users = await self.get_multi(
                db, 
                skip=skip, 
                limit=limit, 
                filters=filters,
                order_by="last_seen",
                order_desc=True
            )
            
            logger.info(f"Found {len(users)} online users")
            return users
            
        except Exception as e:
            logger.error(f"Error getting online users: {e}")
            return []

    async def update_user_status(
        self, 
        db: AsyncSession, 
        user_id: int, 
        is_online: bool
    ) -> Optional[User]:
        """Update user online status."""
        try:
            user = await self.get(db, user_id)
            if not user:
                logger.warning(f"User with ID {user_id} not found")
                return None
            
            user.is_online = is_online
            if is_online:
                from datetime import datetime
                user.last_seen = datetime.utcnow()
            
            await db.commit()
            await db.refresh(user)
            
            logger.info(f"User status updated: {user.email} - online: {is_online}")
            return user
            
        except Exception as e:
            logger.error(f"Error updating user status for {user_id}: {e}")
            await db.rollback()
            return None

    async def verify_email(
        self, 
        db: AsyncSession, 
        user_id: int
    ) -> Optional[User]:
        """Verify user email address."""
        try:
            user = await self.get(db, user_id)
            if not user:
                logger.warning(f"User with ID {user_id} not found")
                return None
            
            user.is_verified = True
            from datetime import datetime
            user.email_verified_at = datetime.utcnow()
            user.email_verification_token = None
            
            await db.commit()
            await db.refresh(user)
            
            logger.info(f"Email verified for user: {user.email}")
            return user
            
        except Exception as e:
            logger.error(f"Error verifying email for user {user_id}: {e}")
            await db.rollback()
            return None

    async def deactivate_user(
        self, 
        db: AsyncSession, 
        user_id: int
    ) -> Optional[User]:
        """Deactivate user account."""
        try:
            user = await self.get(db, user_id)
            if not user:
                logger.warning(f"User with ID {user_id} not found")
                return None
            
            user.is_active = False
            user.is_online = False
            
            await db.commit()
            await db.refresh(user)
            
            logger.info(f"User deactivated: {user.email}")
            return user
            
        except Exception as e:
            logger.error(f"Error deactivating user {user_id}: {e}")
            await db.rollback()
            return None


    async def update_user_profile(
        self, 
        db: AsyncSession, 
        user: User, 
        user_update: UserUpdate
    ) -> Optional[User]:
        """Update user profile information."""
        try:
            # Get the user from the database to ensure it's attached to the session
            db_user = await get_user_by_id(db, user.id)
            if not db_user:
                logger.warning(f"User with ID {user.id} not found")
                return None
            
            # Update user data
            update_data = user_update.dict(exclude_unset=True)
            updated_user = await update_user(db, db_user, update_data)
            
            logger.info(f"User profile updated successfully: {updated_user.email}")
            return updated_user
            
        except Exception as e:
            logger.error(f"Error updating user profile: {e}")
            await db.rollback()
            return None

    async def search_users(
        self, 
        db: AsyncSession, 
        query: str, 
        page: int = 1, 
        size: int = 10,
        exclude_user_id: Optional[int] = None
    ) -> PaginatedResponse[UserResponse]:
        """Search users with pagination."""
        try:
            # Calculate offset
            offset = (page - 1) * size
            
            # Build search query
            search_filter = or_(
                User.username.ilike(f"%{query}%"),
                User.first_name.ilike(f"%{query}%"),
                User.last_name.ilike(f"%{query}%"),
                User.email.ilike(f"%{query}%")
            )
            
            # Add exclusion filter if provided
            if exclude_user_id:
                search_filter = and_(search_filter, User.id != exclude_user_id)
            
            # Get total count
            count_result = await db.execute(
                select(User).where(
                    and_(
                        search_filter,
                        User.is_active == True
                    )
                )
            )
            total = len(count_result.scalars().all())
            
            # Get paginated results
            result = await db.execute(
                select(User).where(
                    and_(
                        search_filter,
                        User.is_active == True
                    )
                ).offset(offset).limit(size)
            )
            users = result.scalars().all()
            
            # Convert User objects to UserResponse objects
            user_responses = [UserResponse.model_validate(user) for user in users]
            
            # Calculate pagination info
            total_pages = (total + size - 1) // size
            has_next = page < total_pages
            has_prev = page > 1
            
            return PaginatedResponse(
                items=user_responses,
                total=total,
                page=page,
                size=size,
                pages=total_pages,
                has_next=has_next,
                has_prev=has_prev
            )
            
        except Exception as e:
            logger.error(f"Error searching users with query {query}: {e}")
            return PaginatedResponse(
                items=[],
                total=0,
                page=page,
                size=size,
                pages=0,
                has_next=False,
                has_prev=False
            )

    async def deactivate_user(
        self, 
        db: AsyncSession, 
        user: User
    ) -> bool:
        """Deactivate user account."""
        try:
            user.is_active = False
            user.is_online = False
            
            await db.commit()
            
            logger.info(f"User deactivated: {user.email}")
            return True
            
        except Exception as e:
            logger.error(f"Error deactivating user {user.id}: {e}")
            await db.rollback()
            return False

    async def update_user_online_status(
        self, 
        db: AsyncSession, 
        user_id: int, 
        is_online: bool
    ) -> Optional[User]:
        """Update user online status and last seen timestamp."""
        try:
            user = await get_by_id(db, User, user_id)
            if not user:
                logger.warning(f"User with ID {user_id} not found")
                return None
            
            user.is_online = is_online
            if is_online:
                from datetime import datetime
                user.last_seen = datetime.utcnow()
            
            await db.commit()
            await db.refresh(user)
            
            logger.info(f"User online status updated: {user.email} - online: {is_online}")
            return user
            
        except Exception as e:
            logger.error(f"Error updating user online status for {user_id}: {e}")
            await db.rollback()
            return None

    async def update_last_seen(
        self, 
        db: AsyncSession, 
        user_id: int
    ) -> Optional[User]:
        """Update user's last seen timestamp."""
        try:
            user = await get_by_id(db, User, user_id)
            if not user:
                logger.warning(f"User with ID {user_id} not found")
                return None
            
            from datetime import datetime
            user.last_seen = datetime.utcnow()
            
            await db.commit()
            await db.refresh(user)
            
            logger.debug(f"Last seen updated for user: {user.email}")
            return user
            
        except Exception as e:
            logger.error(f"Error updating last seen for user {user_id}: {e}")
            await db.rollback()
            return None

    async def get_user_status_summary(
        self, 
        db: AsyncSession, 
        user_id: int
    ) -> Dict[str, any]:
        """Get comprehensive user status summary."""
        try:
            user = await get_by_id(db, User, user_id)
            if not user:
                return {"error": "User not found"}
            
            from datetime import datetime, timedelta
            
            status_summary = {
                "user_id": user.id,
                "username": user.username,
                "is_online": user.is_online,
                "is_active": user.is_active,
                "is_verified": user.is_verified,
                "last_seen": user.last_seen.isoformat() if user.last_seen else None,
                "account_created": user.created_at.isoformat(),
                "last_updated": user.updated_at.isoformat()
            }
            
            # Calculate activity level
            if user.is_online:
                status_summary["activity_level"] = "online"
                status_summary["activity_description"] = "Currently online"
            elif user.last_seen:
                time_since_last_seen = datetime.utcnow() - user.last_seen
                if time_since_last_seen < timedelta(minutes=5):
                    status_summary["activity_level"] = "recently_active"
                    status_summary["activity_description"] = "Was online just now"
                elif time_since_last_seen < timedelta(hours=1):
                    minutes = int(time_since_last_seen.total_seconds() / 60)
                    status_summary["activity_level"] = "active_today"
                    status_summary["activity_description"] = f"Was online {minutes} minutes ago"
                elif time_since_last_seen < timedelta(hours=24):
                    hours = int(time_since_last_seen.total_seconds() / 3600)
                    status_summary["activity_level"] = "active_today"
                    status_summary["activity_description"] = f"Was online {hours} hours ago"
                elif time_since_last_seen < timedelta(days=7):
                    days = int(time_since_last_seen.total_seconds() / 86400)
                    status_summary["activity_level"] = "active_this_week"
                    status_summary["activity_description"] = f"Was online {days} days ago"
                else:
                    status_summary["activity_level"] = "inactive"
                    status_summary["activity_description"] = "Hasn't been online recently"
            else:
                status_summary["activity_level"] = "unknown"
                status_summary["activity_description"] = "No activity information"
            
            # Account status
            if not user.is_active:
                status_summary["account_status"] = "inactive"
                status_summary["account_description"] = "Account is deactivated"
            elif user.is_locked:
                status_summary["account_status"] = "locked"
                status_summary["account_description"] = "Account is temporarily locked"
            elif not user.is_verified:
                status_summary["account_status"] = "unverified"
                status_summary["account_description"] = "Email not verified"
            else:
                status_summary["account_status"] = "active"
                status_summary["account_description"] = "Account is active and verified"
            
            return status_summary
            
        except Exception as e:
            logger.error(f"Error getting user status summary for {user_id}: {e}")
            return {"error": "Failed to get status summary"}

    async def get_users_by_status(
        self, 
        db: AsyncSession, 
        status_filter: str = "all",
        page: int = 1,
        size: int = 50
    ) -> PaginatedResponse[UserResponse]:
        """Get users filtered by their status."""
        try:
            # Calculate offset
            offset = (page - 1) * size
            
            # Build query based on status filter
            base_query = select(User).where(User.is_active == True)
            
            if status_filter == "online":
                base_query = base_query.where(User.is_online == True)
            elif status_filter == "offline":
                base_query = base_query.where(User.is_online == False)
            elif status_filter == "verified":
                base_query = base_query.where(User.is_verified == True)
            elif status_filter == "recent":
                from datetime import datetime, timedelta
                recent_threshold = datetime.utcnow() - timedelta(hours=24)
                base_query = base_query.where(User.last_seen >= recent_threshold)
            
            # Get total count
            count_query = base_query
            count_result = await db.execute(count_query)
            total = len(count_result.scalars().all())
            
            # Get paginated results
            query = base_query.order_by(
                User.is_online.desc(),
                User.last_seen.desc()
            ).offset(offset).limit(size)
            
            result = await db.execute(query)
            users = result.scalars().all()
            
            # Convert to UserResponse objects
            user_responses = [UserResponse.model_validate(user) for user in users]
            
            # Calculate pagination info
            total_pages = (total + size - 1) // size
            has_next = page < total_pages
            has_prev = page > 1
            
            return PaginatedResponse(
                items=user_responses,
                total=total,
                page=page,
                size=size,
                pages=total_pages,
                has_next=has_next,
                has_prev=has_prev
            )
            
        except Exception as e:
            logger.error(f"Error getting users by status {status_filter}: {e}")
            return PaginatedResponse(
                items=[],
                total=0,
                page=page,
                size=size,
                pages=0,
                has_next=False,
                has_prev=False
            )

    async def get_user_activity_timeline(
        self, 
        db: AsyncSession, 
        user_id: int,
        days: int = 7
    ) -> List[Dict[str, any]]:
        """Get user activity timeline for the specified number of days."""
        try:
            user = await get_by_id(db, User, user_id)
            if not user:
                return []
            
            from datetime import datetime, timedelta
            
            timeline = []
            
            # Add account creation
            timeline.append({
                "type": "account_created",
                "timestamp": user.created_at.isoformat(),
                "description": "Account was created"
            })
            
            # Add email verification if verified
            if user.is_verified and user.email_verified_at:
                timeline.append({
                    "type": "email_verified",
                    "timestamp": user.email_verified_at.isoformat(),
                    "description": "Email was verified"
                })
            
            # Add last seen activity
            if user.last_seen:
                timeline.append({
                    "type": "last_seen",
                    "timestamp": user.last_seen.isoformat(),
                    "description": f"Last seen {'online' if user.is_online else 'offline'}"
                })
            
            # Add account updates
            if user.updated_at and user.updated_at != user.created_at:
                timeline.append({
                    "type": "profile_updated",
                    "timestamp": user.updated_at.isoformat(),
                    "description": "Profile was last updated"
                })
            
            # Sort timeline by timestamp
            timeline.sort(key=lambda x: x["timestamp"], reverse=True)
            
            return timeline
            
        except Exception as e:
            logger.error(f"Error getting activity timeline for user {user_id}: {e}")
            return []

    def _hash_password(self, password: str) -> str:
        """Hash password using bcrypt."""
        import bcrypt
        
        # Ensure password is not longer than 72 bytes for bcrypt compatibility
        if len(password.encode('utf-8')) > 72:
            password = password[:72]
        
        return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


"""User service for handling user business logic."""

from typing import List, Optional, Tuple
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.crud import (
    get_user_by_id, get_user_by_email, get_user_by_username, get_user_by_uuid,
    create_user, update_user, delete_user, get_online_users, get_verified_users,
    search_users, update_user_status, update_last_seen, verify_user_email,
    deactivate_user, count_users, count_online_users, get_recent_users,
    get_users_by_status, get_user_stats, check_user_exists, get_users_paginated,
    bulk_update_user_status, get_inactive_users, create_auth_user,
    increment_failed_login_attempts, reset_failed_login_attempts, logout_user,
    update_user_password
)
from app.services.cache_service import cache_service, CacheKeys


class UserBusinessService:
    """Business logic service for users."""

    def __init__(self, db: AsyncSession) -> None:
        """Initialize user service."""
        self.db = db

    async def get_user_by_id(self, user_id: int) -> Optional[User]:
        """Get user by ID."""
        return await get_user_by_id(self.db, user_id)

    async def get_user_by_email(self, email: str) -> Optional[User]:
        """Get user by email."""
        return await get_user_by_email(self.db, email)

    async def get_user_by_username(self, username: str) -> Optional[User]:
        """Get user by username."""
        return await get_user_by_username(self.db, username)

    async def get_user_by_uuid(self, user_uuid: UUID) -> Optional[User]:
        """Get user by UUID."""
        return await get_user_by_uuid(self.db, user_uuid)

    async def create_user(self, user_data: dict) -> User:
        """Create a new user."""
        return await create_user(self.db, user_data)

    async def update_user(self, user: User, update_data: dict) -> User:
        """Update a user."""
        return await update_user(self.db, user, update_data)

    async def delete_user(self, user_id: int, soft_delete: bool = True) -> Optional[User]:
        """Delete a user."""
        return await delete_user(self.db, user_id, soft_delete)

    async def get_online_users(self, limit: int = 100) -> List[User]:
        """Get online users."""
        return await get_online_users(self.db, limit)

    async def get_verified_users(self, limit: int = 100) -> List[User]:
        """Get verified users."""
        return await get_verified_users(self.db, limit)

    async def search_users(
        self, 
        search_term: str, 
        limit: int = 50, 
        exclude_user_id: Optional[int] = None
    ) -> List[User]:
        """Search users by username, email, or name."""
        return await search_users(self.db, search_term, limit, exclude_user_id)

    async def update_user_status(self, user_id: int, is_online: bool) -> Optional[User]:
        """Update user online status."""
        return await update_user_status(self.db, user_id, is_online)

    async def update_last_seen(self, user_id: int) -> Optional[User]:
        """Update user's last seen timestamp."""
        return await update_last_seen(self.db, user_id)

    async def verify_user_email(self, user_id: int) -> Optional[User]:
        """Verify user email."""
        return await verify_user_email(self.db, user_id)

    async def deactivate_user(self, user_id: int) -> Optional[User]:
        """Deactivate a user."""
        return await deactivate_user(self.db, user_id)

    async def get_user_statistics(self, user_id: int) -> dict:
        """Get user statistics."""
        return await get_user_stats(self.db, user_id)

    async def check_user_exists(self, user_id: int) -> bool:
        """Check if user exists."""
        return await check_user_exists(self.db, user_id)

    async def get_users_paginated(
        self, 
        page: int = 1, 
        per_page: int = 20, 
        exclude_user_id: Optional[int] = None
    ) -> Tuple[List[User], int]:
        """Get users with pagination."""
        return await get_users_paginated(self.db, page, per_page, exclude_user_id)

    async def bulk_update_user_status(
        self, 
        user_ids: List[int], 
        is_online: bool
    ) -> List[User]:
        """Bulk update user online status."""
        return await bulk_update_user_status(self.db, user_ids, is_online)

    async def get_inactive_users(
        self, 
        days_inactive: int = 30, 
        limit: int = 100
    ) -> List[User]:
        """Get users inactive for specified days."""
        return await get_inactive_users(self.db, days_inactive, limit)

    async def create_auth_user(
        self,
        email: str,
        username: str,
        password: str,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None
    ) -> Optional[User]:
        """Create a new authenticated user."""
        return await create_auth_user(
            self.db, email, username, password, first_name, last_name
        )

    async def increment_failed_login_attempts(self, user: User) -> User:
        """Increment failed login attempts for a user."""
        return await increment_failed_login_attempts(self.db, user)

    async def reset_failed_login_attempts(self, user: User) -> User:
        """Reset failed login attempts for a user."""
        return await reset_failed_login_attempts(self.db, user)

    async def logout_user(self, user: User) -> User:
        """Logout a user (set offline)."""
        return await logout_user(self.db, user)

    async def update_user_password(self, user: User, new_password: str) -> User:
        """Update user password."""
        return await update_user_password(self.db, user, new_password)

    async def get_recent_users(self, limit: int = 20) -> List[User]:
        """Get recently created users."""
        return await get_recent_users(self.db, limit)

    async def get_users_by_status(self, is_active: bool, limit: int = 100) -> List[User]:
        """Get users by active status."""
        return await get_users_by_status(self.db, is_active, limit)

    async def count_total_users(self) -> int:
        """Count total users."""
        return await count_users(self.db)

    async def count_online_users(self) -> int:
        """Count online users."""
        return await count_online_users(self.db)

