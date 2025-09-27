"""Tests for authentication API endpoints."""

import pytest
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.user import User
from app.services.auth_service import AuthService
from app.services.password_service import PasswordService

client = TestClient(app)


@pytest.mark.asyncio
async def test_register_success(db: AsyncSession):
    """Test successful user registration."""
    user_data = {
        "email": "test@example.com",
        "username": "testuser",
        "password": "SecurePassword123!",
        "first_name": "Test",
        "last_name": "User"
    }
    
    response = client.post("/api/auth/register", json=user_data)
    
    assert response.status_code == 201
    data = response.json()
    
    assert "user" in data
    assert "token" in data
    assert data["user"]["email"] == user_data["email"]
    assert data["user"]["username"] == user_data["username"]
    assert data["token"]["token_type"] == "bearer"
    assert "access_token" in data["token"]
    assert "refresh_token" in data["token"]


@pytest.mark.asyncio
async def test_register_duplicate_email(db: AsyncSession):
    """Test registration with duplicate email."""
    # Create existing user
    await AuthService.create_user(
        db=db,
        email="existing@example.com",
        username="existing",
        password="Password123!"
    )
    
    user_data = {
        "email": "existing@example.com",
        "username": "newuser",
        "password": "SecurePassword123!"
    }
    
    response = client.post("/api/auth/register", json=user_data)
    
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


@pytest.mark.asyncio
async def test_register_duplicate_username(db: AsyncSession):
    """Test registration with duplicate username."""
    # Create existing user
    await AuthService.create_user(
        db=db,
        email="existing@example.com",
        username="existing",
        password="Password123!"
    )
    
    user_data = {
        "email": "new@example.com",
        "username": "existing",
        "password": "SecurePassword123!"
    }
    
    response = client.post("/api/auth/register", json=user_data)
    
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


@pytest.mark.asyncio
async def test_register_weak_password(db: AsyncSession):
    """Test registration with weak password."""
    user_data = {
        "email": "test@example.com",
        "username": "testuser",
        "password": "123"
    }
    
    response = client.post("/api/auth/register", json=user_data)
    
    assert response.status_code == 400
    assert "Password validation failed" in response.json()["detail"]


@pytest.mark.asyncio
async def test_login_success(db: AsyncSession):
    """Test successful login."""
    # Create user
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    login_data = {
        "email": "test@example.com",
        "password": "SecurePassword123!"
    }
    
    response = client.post("/api/auth/login", json=login_data)
    
    assert response.status_code == 200
    data = response.json()
    
    assert "user" in data
    assert "token" in data
    assert data["user"]["email"] == login_data["email"]
    assert data["token"]["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_invalid_credentials(db: AsyncSession):
    """Test login with invalid credentials."""
    login_data = {
        "email": "nonexistent@example.com",
        "password": "WrongPassword"
    }
    
    response = client.post("/api/auth/login", json=login_data)
    
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


@pytest.mark.asyncio
async def test_login_inactive_user(db: AsyncSession):
    """Test login with inactive user."""
    # Create inactive user
    user = await AuthService.create_user(
        db=db,
        email="inactive@example.com",
        username="inactive",
        password="SecurePassword123!"
    )
    user.is_active = False
    await db.commit()
    
    login_data = {
        "email": "inactive@example.com",
        "password": "SecurePassword123!"
    }
    
    response = client.post("/api/auth/login", json=login_data)
    
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


@pytest.mark.asyncio
async def test_refresh_token_success(db: AsyncSession):
    """Test successful token refresh."""
    # Create user and get tokens
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    refresh_token = AuthService.create_refresh_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    refresh_data = {"refresh_token": refresh_token}
    
    response = client.post("/api/auth/refresh", json=refresh_data)
    
    assert response.status_code == 200
    data = response.json()
    
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_refresh_token_invalid(db: AsyncSession):
    """Test token refresh with invalid token."""
    refresh_data = {"refresh_token": "invalid_token"}
    
    response = client.post("/api/auth/refresh", json=refresh_data)
    
    assert response.status_code == 401
    assert "Invalid refresh token" in response.json()["detail"]


@pytest.mark.asyncio
async def test_logout_success(db: AsyncSession):
    """Test successful logout."""
    # Create user and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    refresh_token = AuthService.create_refresh_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    logout_data = {"refresh_token": refresh_token}
    
    response = client.post("/api/auth/logout", json=logout_data, headers=headers)
    
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_verify_email_success(db: AsyncSession):
    """Test successful email verification."""
    # Create user with verification token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    # Set verification token
    user.email_verification_token = "test_token_123"
    await db.commit()
    
    verification_data = {"token": "test_token_123"}
    
    response = client.post("/api/auth/verify-email", json=verification_data)
    
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_verify_email_invalid_token(db: AsyncSession):
    """Test email verification with invalid token."""
    verification_data = {"token": "invalid_token"}
    
    response = client.post("/api/auth/verify-email", json=verification_data)
    
    assert response.status_code == 400
    assert "Invalid verification token" in response.json()["detail"]


@pytest.mark.asyncio
async def test_forgot_password_success(db: AsyncSession):
    """Test successful password reset request."""
    # Create user
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    reset_data = {"email": "test@example.com"}
    
    response = client.post("/api/auth/forgot-password", json=reset_data)
    
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_forgot_password_nonexistent_email(db: AsyncSession):
    """Test password reset request with nonexistent email."""
    reset_data = {"email": "nonexistent@example.com"}
    
    response = client.post("/api/auth/forgot-password", json=reset_data)
    
    # Should return success to prevent email enumeration
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_reset_password_success(db: AsyncSession):
    """Test successful password reset."""
    # Create user with reset token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    # Set reset token
    user.password_reset_token = "test_reset_token_123"
    user.password_reset_expires = datetime.utcnow() + timedelta(hours=1)
    await db.commit()
    
    reset_data = {
        "token": "test_reset_token_123",
        "new_password": "NewSecurePassword123!"
    }
    
    response = client.post("/api/auth/reset-password", json=reset_data)
    
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_reset_password_invalid_token(db: AsyncSession):
    """Test password reset with invalid token."""
    reset_data = {
        "token": "invalid_token",
        "new_password": "NewSecurePassword123!"
    }
    
    response = client.post("/api/auth/reset-password", json=reset_data)
    
    assert response.status_code == 400
    assert "Invalid or expired reset token" in response.json()["detail"]


@pytest.mark.asyncio
async def test_change_password_success(db: AsyncSession):
    """Test successful password change."""
    # Create user and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    password_data = {
        "current_password": "SecurePassword123!",
        "new_password": "NewSecurePassword123!"
    }
    
    response = client.post("/api/auth/change-password", json=password_data, headers=headers)
    
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_change_password_wrong_current(db: AsyncSession):
    """Test password change with wrong current password."""
    # Create user and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="SecurePassword123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    password_data = {
        "current_password": "WrongPassword",
        "new_password": "NewSecurePassword123!"
    }
    
    response = client.post("/api/auth/change-password", json=password_data, headers=headers)
    
    assert response.status_code == 400
    assert "Current password is incorrect" in response.json()["detail"]


def test_password_validation():
    """Test password validation service."""
    # Test weak password
    result = PasswordService.validate_password("123")
    assert result["is_valid"] is False
    assert "at least 8 characters" in result["message"]
    
    # Test strong password
    result = PasswordService.validate_password("SecurePassword123!")
    assert result["is_valid"] is True
    assert result["strength_score"] > 60
    
    # Test common password
    result = PasswordService.validate_password("password")
    assert result["is_valid"] is False
    assert "too common" in result["message"]


def test_rate_limiting():
    """Test rate limiting functionality."""
    from app.middleware.rate_limiting import RateLimiter
    
    rate_limiter = RateLimiter(max_requests=2, window_seconds=60)
    
    # Should allow first 2 requests
    assert rate_limiter.is_allowed("127.0.0.1") is True
    assert rate_limiter.is_allowed("127.0.0.1") is True
    
    # Should block third request
    assert rate_limiter.is_allowed("127.0.0.1") is False
