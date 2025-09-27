"""Tests for user service."""

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.user import UserCreate, UserUpdate
from app.services.user_service import UserService


class TestUserService:
    """Test cases for UserService."""

    @pytest.mark.asyncio
    async def test_create_user_success(self, db_session: AsyncSession, test_user_data):
        """Test successful user creation."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        user = await service.create_user(db_session, user_in)
        
        assert user is not None
        assert user.email == test_user_data["email"]
        assert user.username == test_user_data["username"]
        assert user.first_name == test_user_data["first_name"]
        assert user.last_name == test_user_data["last_name"]
        assert user.is_active is True
        assert user.is_verified is False

    @pytest.mark.asyncio
    async def test_create_user_duplicate_email(self, db_session: AsyncSession, test_user_data):
        """Test user creation with duplicate email."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create first user
        await service.create_user(db_session, user_in)
        
        # Try to create user with same email
        user_in_2 = UserCreate(
            email=test_user_data["email"],
            username="different_username",
            password="password123"
        )
        user = await service.create_user(db_session, user_in_2)
        
        assert user is None

    @pytest.mark.asyncio
    async def test_create_user_duplicate_username(self, db_session: AsyncSession, test_user_data):
        """Test user creation with duplicate username."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create first user
        await service.create_user(db_session, user_in)
        
        # Try to create user with same username
        user_in_2 = UserCreate(
            email="different@example.com",
            username=test_user_data["username"],
            password="password123"
        )
        user = await service.create_user(db_session, user_in_2)
        
        assert user is None

    @pytest.mark.asyncio
    async def test_update_user_success(self, db_session: AsyncSession, test_user_data):
        """Test successful user update."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        user = await service.create_user(db_session, user_in)
        assert user is not None
        
        # Update user
        update_data = UserUpdate(
            first_name="Updated",
            last_name="Name",
            bio="Updated bio"
        )
        updated_user = await service.update_user(db_session, user.id, update_data)
        
        assert updated_user is not None
        assert updated_user.first_name == "Updated"
        assert updated_user.last_name == "Name"
        assert updated_user.bio == "Updated bio"

    @pytest.mark.asyncio
    async def test_update_user_nonexistent(self, db_session: AsyncSession):
        """Test updating nonexistent user."""
        service = UserService()
        update_data = UserUpdate(first_name="Updated")
        
        updated_user = await service.update_user(db_session, 999, update_data)
        
        assert updated_user is None

    @pytest.mark.asyncio
    async def test_get_user_by_email(self, db_session: AsyncSession, test_user_data):
        """Test getting user by email."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        created_user = await service.create_user(db_session, user_in)
        
        # Get user by email
        user = await service.get_user_by_email(db_session, test_user_data["email"])
        
        assert user is not None
        assert user.id == created_user.id
        assert user.email == test_user_data["email"]

    @pytest.mark.asyncio
    async def test_get_user_by_username(self, db_session: AsyncSession, test_user_data):
        """Test getting user by username."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        created_user = await service.create_user(db_session, user_in)
        
        # Get user by username
        user = await service.get_user_by_username(db_session, test_user_data["username"])
        
        assert user is not None
        assert user.id == created_user.id
        assert user.username == test_user_data["username"]

    @pytest.mark.asyncio
    async def test_search_users(self, db_session: AsyncSession, test_user_data, test_user_data_2):
        """Test searching users."""
        service = UserService()
        
        # Create users
        user_in_1 = UserCreate(**test_user_data)
        user_in_2 = UserCreate(**test_user_data_2)
        
        await service.create_user(db_session, user_in_1)
        await service.create_user(db_session, user_in_2)
        
        # Search for users
        users = await service.search_users(db_session, "test", limit=10)
        
        assert len(users) >= 2
        assert any(user.email == test_user_data["email"] for user in users)
        assert any(user.email == test_user_data_2["email"] for user in users)

    @pytest.mark.asyncio
    async def test_get_online_users(self, db_session: AsyncSession, test_user_data):
        """Test getting online users."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        user = await service.create_user(db_session, user_in)
        
        # Set user online
        await service.update_user_status(db_session, user.id, True)
        
        # Get online users
        online_users = await service.get_online_users(db_session)
        
        assert len(online_users) >= 1
        assert any(u.id == user.id for u in online_users)

    @pytest.mark.asyncio
    async def test_update_user_status(self, db_session: AsyncSession, test_user_data):
        """Test updating user status."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        user = await service.create_user(db_session, user_in)
        assert user.is_online is False
        
        # Set user online
        updated_user = await service.update_user_status(db_session, user.id, True)
        
        assert updated_user is not None
        assert updated_user.is_online is True

    @pytest.mark.asyncio
    async def test_verify_email(self, db_session: AsyncSession, test_user_data):
        """Test email verification."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        user = await service.create_user(db_session, user_in)
        assert user.is_verified is False
        
        # Verify email
        verified_user = await service.verify_email(db_session, user.id)
        
        assert verified_user is not None
        assert verified_user.is_verified is True

    @pytest.mark.asyncio
    async def test_deactivate_user(self, db_session: AsyncSession, test_user_data):
        """Test user deactivation."""
        service = UserService()
        user_in = UserCreate(**test_user_data)
        
        # Create user
        user = await service.create_user(db_session, user_in)
        assert user.is_active is True
        
        # Deactivate user
        deactivated_user = await service.deactivate_user(db_session, user.id)
        
        assert deactivated_user is not None
        assert deactivated_user.is_active is False
        assert deactivated_user.is_online is False
