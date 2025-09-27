"""Tests for user management API endpoints."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.user import User
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.mark.asyncio
async def test_get_current_user_profile(db: AsyncSession):
    """Test getting current user profile."""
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
    response = client.get("/api/users/me", headers=headers)
    
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == user.email
    assert data["username"] == user.username


@pytest.mark.asyncio
async def test_get_current_user_profile_unauthorized():
    """Test getting current user profile without authentication."""
    response = client.get("/api/users/me")
    
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_update_current_user_profile(db: AsyncSession):
    """Test updating current user profile."""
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
    update_data = {
        "first_name": "Updated",
        "last_name": "Name",
        "bio": "Updated bio"
    }
    
    response = client.put("/api/users/me", json=update_data, headers=headers)
    
    assert response.status_code == 200
    data = response.json()
    assert data["first_name"] == update_data["first_name"]
    assert data["last_name"] == update_data["last_name"]
    assert data["bio"] == update_data["bio"]


@pytest.mark.asyncio
async def test_delete_current_user(db: AsyncSession):
    """Test deleting current user account."""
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
    response = client.delete("/api/users/me", headers=headers)
    
    assert response.status_code == 200
    assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_search_users(db: AsyncSession):
    """Test searching for users."""
    # Create test users
    user1 = await AuthService.create_user(
        db=db,
        email="user1@example.com",
        username="user1",
        password="Password123!",
        first_name="John",
        last_name="Doe"
    )
    
    user2 = await AuthService.create_user(
        db=db,
        email="user2@example.com",
        username="user2",
        password="Password123!",
        first_name="Jane",
        last_name="Smith"
    )
    
    # Create searching user and get access token
    searcher = await AuthService.create_user(
        db=db,
        email="searcher@example.com",
        username="searcher",
        password="Password123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": searcher.id, "email": searcher.email, "username": searcher.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    response = client.get("/api/users/search?query=John", headers=headers)
    
    assert response.status_code == 200
    data = response.json()
    assert data["total"] >= 1
    assert len(data["items"]) >= 1
    assert any(user["username"] == "user1" for user in data["items"])


@pytest.mark.asyncio
async def test_search_users_unauthorized():
    """Test searching users without authentication."""
    response = client.get("/api/users/search?query=test")
    
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_user_by_id(db: AsyncSession):
    """Test getting user by ID."""
    # Create users
    user1 = await AuthService.create_user(
        db=db,
        email="user1@example.com",
        username="user1",
        password="Password123!"
    )
    
    user2 = await AuthService.create_user(
        db=db,
        email="user2@example.com",
        username="user2",
        password="Password123!"
    )
    
    # Get access token for user1
    access_token = AuthService.create_access_token(
        data={"user_id": user1.id, "email": user1.email, "username": user1.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    
    # Test getting own profile (should return full data)
    response = client.get(f"/api/users/{user1.id}", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == user1.email  # Should include email for own profile
    
    # Test getting other user's profile (should return limited data)
    response = client.get(f"/api/users/{user2.id}", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == user2.username
    assert "email" not in data  # Should not include email for other users


@pytest.mark.asyncio
async def test_get_user_by_id_not_found(db: AsyncSession):
    """Test getting non-existent user by ID."""
    # Create user and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="Password123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    response = client.get("/api/users/99999", headers=headers)
    
    assert response.status_code == 404
    assert "User not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_user_by_username(db: AsyncSession):
    """Test getting user by username."""
    # Create users
    user1 = await AuthService.create_user(
        db=db,
        email="user1@example.com",
        username="user1",
        password="Password123!"
    )
    
    user2 = await AuthService.create_user(
        db=db,
        email="user2@example.com",
        username="user2",
        password="Password123!"
    )
    
    # Get access token for user1
    access_token = AuthService.create_access_token(
        data={"user_id": user1.id, "email": user1.email, "username": user1.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    
    # Test getting own profile
    response = client.get("/api/users/username/user1", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == user1.email  # Should include email for own profile
    
    # Test getting other user's profile
    response = client.get("/api/users/username/user2", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == user2.username
    assert "email" not in data  # Should not include email for other users


@pytest.mark.asyncio
async def test_get_user_by_username_not_found(db: AsyncSession):
    """Test getting non-existent user by username."""
    # Create user and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="Password123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    response = client.get("/api/users/username/nonexistent", headers=headers)
    
    assert response.status_code == 404
    assert "User not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_avatar_placeholder(db: AsyncSession):
    """Test avatar upload placeholder (Stage 6B feature)."""
    # Create user and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="Password123!"
    )
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    response = client.post("/api/users/me/avatar", headers=headers)
    
    assert response.status_code == 200
    assert "Stage 6B" in response.json()["message"]


@pytest.mark.asyncio
async def test_delete_avatar(db: AsyncSession):
    """Test deleting user avatar."""
    # Create user with avatar and get access token
    user = await AuthService.create_user(
        db=db,
        email="test@example.com",
        username="testuser",
        password="Password123!"
    )
    
    # Set avatar URL
    user.avatar_url = "https://example.com/avatar.jpg"
    await db.commit()
    
    access_token = AuthService.create_access_token(
        data={"user_id": user.id, "email": user.email, "username": user.username}
    )
    
    headers = {"Authorization": f"Bearer {access_token}"}
    response = client.delete("/api/users/me/avatar", headers=headers)
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    
    # Verify avatar was removed
    await db.refresh(user)
    assert user.avatar_url is None
