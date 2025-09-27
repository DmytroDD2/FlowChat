"""Tests for authentication service."""

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.services.auth_service import AuthService
from app.crud.user_crud import get_user_by_email


class TestAuthService:
    """Test cases for AuthService."""

    def test_verify_password(self):
        """Test password verification."""
        password = "TestPassword123"
        hashed = AuthService.get_password_hash(password)
        
        assert AuthService.verify_password(password, hashed) is True
        assert AuthService.verify_password("wrong_password", hashed) is False

    def test_get_password_hash(self):
        """Test password hashing."""
        password = "TestPassword123"
        hashed = AuthService.get_password_hash(password)
        
        assert hashed != password
        assert len(hashed) > 0
        assert hashed.startswith("$2b$")

    def test_create_access_token(self):
        """Test access token creation."""
        data = {"user_id": 1, "email": "test@example.com", "username": "testuser"}
        token = AuthService.create_access_token(data)
        
        assert isinstance(token, str)
        assert len(token) > 0

    def test_create_refresh_token(self):
        """Test refresh token creation."""
        data = {"user_id": 1, "email": "test@example.com", "username": "testuser"}
        token = AuthService.create_refresh_token(data)
        
        assert isinstance(token, str)
        assert len(token) > 0

    def test_verify_token_valid(self):
        """Test token verification with valid token."""
        data = {"user_id": 1, "email": "test@example.com", "username": "testuser"}
        token = AuthService.create_access_token(data)
        token_data = AuthService.verify_token(token)
        
        assert token_data is not None
        assert token_data.user_id == 1
        assert token_data.email == "test@example.com"
        assert token_data.username == "testuser"

    def test_verify_token_invalid(self):
        """Test token verification with invalid token."""
        token_data = AuthService.verify_token("invalid_token")
        assert token_data is None

    @pytest.mark.asyncio
    async def test_authenticate_user_success(self, db_session: AsyncSession, test_user_data):
        """Test successful user authentication."""
        # Create user
        user = await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"],
            first_name=test_user_data["first_name"],
            last_name=test_user_data["last_name"]
        )
        assert user is not None
        
        # Authenticate user
        authenticated_user = await AuthService.authenticate_user(
            db_session,
            email=test_user_data["email"],
            password=test_user_data["password"]
        )
        
        assert authenticated_user is not None
        assert authenticated_user.id == user.id
        assert authenticated_user.email == test_user_data["email"]

    @pytest.mark.asyncio
    async def test_authenticate_user_invalid_password(self, db_session: AsyncSession, test_user_data):
        """Test user authentication with invalid password."""
        # Create user
        await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"],
            first_name=test_user_data["first_name"],
            last_name=test_user_data["last_name"]
        )
        
        # Try to authenticate with wrong password
        authenticated_user = await AuthService.authenticate_user(
            db_session,
            email=test_user_data["email"],
            password="wrong_password"
        )
        
        assert authenticated_user is None

    @pytest.mark.asyncio
    async def test_authenticate_user_nonexistent(self, db_session: AsyncSession):
        """Test authentication with nonexistent user."""
        authenticated_user = await AuthService.authenticate_user(
            db_session,
            email="nonexistent@example.com",
            password="password"
        )
        
        assert authenticated_user is None

    @pytest.mark.asyncio
    async def test_create_user_success(self, db_session: AsyncSession, test_user_data):
        """Test successful user creation."""
        user = await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"],
            first_name=test_user_data["first_name"],
            last_name=test_user_data["last_name"]
        )
        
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
        # Create first user
        await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"]
        )
        
        # Try to create user with same email
        user = await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username="different_username",
            password="password"
        )
        
        assert user is None

    @pytest.mark.asyncio
    async def test_create_user_duplicate_username(self, db_session: AsyncSession, test_user_data):
        """Test user creation with duplicate username."""
        # Create first user
        await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"]
        )
        
        # Try to create user with same username
        user = await AuthService.create_user(
            db_session,
            email="different@example.com",
            username=test_user_data["username"],
            password="password"
        )
        
        assert user is None

    @pytest.mark.asyncio
    async def test_get_user_by_email(self, db_session: AsyncSession, test_user_data):
        """Test getting user by email."""
        # Create user
        created_user = await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"]
        )
        
        # Get user by email
        user = await get_user_by_email(db_session, test_user_data["email"])
        
        assert user is not None
        assert user.id == created_user.id
        assert user.email == test_user_data["email"]

    @pytest.mark.asyncio
    async def test_get_user_by_username(self, db_session: AsyncSession, test_user_data):
        """Test getting user by username."""
        # Create user
        created_user = await AuthService.create_user(
            db_session,
            email=test_user_data["email"],
            username=test_user_data["username"],
            password=test_user_data["password"]
        )
        
        # Get user by username
        user = await AuthService.get_user_by_username(db_session, test_user_data["username"])
        
        assert user is not None
        assert user.id == created_user.id
        assert user.username == test_user_data["username"]
