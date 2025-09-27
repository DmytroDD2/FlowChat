"""Tests for analytics service functionality."""

import pytest
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.message import Message, MessageType, MessageStatus
from app.models.user import User
from app.services.analytics_service import AnalyticsService

client = TestClient(app)


@pytest.mark.asyncio
async def test_message_statistics(db: AsyncSession, test_user: User, test_user2: User):
    """Test message statistics generation."""
    analytics_service = AnalyticsService(db)
    
    # Create some test messages
    message_service = MessageService(db)
    for i in range(5):
        await message_service.create_message(
            content=f"Test message {i}",
            message_type=MessageType.TEXT,
            sender_id=test_user.id,
            receiver_id=test_user2.id,
        )
    
    # Get statistics
    stats = await analytics_service.get_message_statistics(
        user_id=test_user.id,
        days=30,
    )
    
    assert stats["total_messages"] == 5
    assert stats["by_type"]["text"] == 5
    assert stats["period_days"] == 30


@pytest.mark.asyncio
async def test_user_engagement_metrics(db: AsyncSession, test_user: User, test_user2: User):
    """Test user engagement metrics."""
    analytics_service = AnalyticsService(db)
    
    # Create messages
    message_service = MessageService(db)
    for i in range(3):
        await message_service.create_message(
            content=f"Message from user1 {i}",
            message_type=MessageType.TEXT,
            sender_id=test_user.id,
            receiver_id=test_user2.id,
        )
    
    for i in range(2):
        await message_service.create_message(
            content=f"Message from user2 {i}",
            message_type=MessageType.TEXT,
            sender_id=test_user2.id,
            receiver_id=test_user.id,
        )
    
    # Get engagement metrics
    metrics = await analytics_service.get_user_engagement_metrics(
        user_id=test_user.id,
        days=30,
    )
    
    assert metrics["messages_sent"] == 3
    assert metrics["messages_received"] == 2
    assert metrics["total_messages"] == 5
    assert metrics["period_days"] == 30


@pytest.mark.asyncio
async def test_activity_timeline(db: AsyncSession, test_user: User, test_user2: User):
    """Test user activity timeline."""
    analytics_service = AnalyticsService(db)
    
    # Create messages
    message_service = MessageService(db)
    await message_service.create_message(
        content="Test message",
        message_type=MessageType.TEXT,
        sender_id=test_user.id,
        receiver_id=test_user2.id,
    )
    
    # Get activity timeline
    timeline = await analytics_service.get_activity_timeline(
        user_id=test_user.id,
        days=7,
    )
    
    assert len(timeline) > 0
    assert "date" in timeline[0]
    assert "messages_sent" in timeline[0]
    assert "messages_received" in timeline[0]


@pytest.mark.asyncio
async def test_system_analytics(db: AsyncSession, test_user: User, test_user2: User):
    """Test system analytics."""
    analytics_service = AnalyticsService(db)
    
    # Create messages
    message_service = MessageService(db)
    await message_service.create_message(
        content="Test message",
        message_type=MessageType.TEXT,
        sender_id=test_user.id,
        receiver_id=test_user2.id,
    )
    
    # Get system analytics
    analytics = await analytics_service.get_system_analytics(days=30)
    
    assert analytics["total_messages"] >= 1
    assert analytics["active_users"] >= 1
    assert analytics["period_days"] == 30


@pytest.mark.asyncio
async def test_message_volume_by_hour(db: AsyncSession, test_user: User, test_user2: User):
    """Test message volume by hour."""
    analytics_service = AnalyticsService(db)
    
    # Create messages
    message_service = MessageService(db)
    await message_service.create_message(
        content="Test message",
        message_type=MessageType.TEXT,
        sender_id=test_user.id,
        receiver_id=test_user2.id,
    )
    
    # Get hourly volume
    hourly_data = await analytics_service.get_message_volume_by_hour(
        user_id=test_user.id,
        days=7,
    )
    
    assert len(hourly_data) == 24
    assert all("hour" in item and "message_count" in item for item in hourly_data)
    assert sum(item["message_count"] for item in hourly_data) >= 1


@pytest.mark.asyncio
async def test_analytics_api_endpoints(db: AsyncSession, test_user: User, test_user2: User, auth_headers: dict):
    """Test analytics API endpoints."""
    # Create some test data
    message_service = MessageService(db)
    await message_service.create_message(
        content="Test message",
        message_type=MessageType.TEXT,
        sender_id=test_user.id,
        receiver_id=test_user2.id,
    )
    
    # Test message statistics endpoint
    response = client.get(
        "/api/analytics/messages/statistics?days=30",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert "total_messages" in data
    assert "by_type" in data
    
    # Test user engagement endpoint
    response = client.get(
        "/api/analytics/user/engagement?days=30",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert "messages_sent" in data
    assert "messages_received" in data
    
    # Test activity timeline endpoint
    response = client.get(
        "/api/analytics/user/activity-timeline?days=7",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    
    # Test system analytics endpoint
    response = client.get(
        "/api/analytics/system/overview?days=30",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert "total_users" in data
    assert "active_users" in data
    
    # Test hourly volume endpoint
    response = client.get(
        "/api/analytics/messages/hourly-volume?days=7",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 24


@pytest.mark.asyncio
async def test_analytics_with_filters(db: AsyncSession, test_user: User, test_user2: User):
    """Test analytics with different filters."""
    analytics_service = AnalyticsService(db)
    
    # Create messages
    message_service = MessageService(db)
    await message_service.create_message(
        content="Test message",
        message_type=MessageType.TEXT,
        sender_id=test_user.id,
        receiver_id=test_user2.id,
    )
    
    # Test with different time periods
    stats_7_days = await analytics_service.get_message_statistics(
        user_id=test_user.id,
        days=7,
    )
    
    stats_30_days = await analytics_service.get_message_statistics(
        user_id=test_user.id,
        days=30,
    )
    
    assert stats_7_days["period_days"] == 7
    assert stats_30_days["period_days"] == 30
    assert stats_7_days["total_messages"] == stats_30_days["total_messages"]


@pytest.mark.asyncio
async def test_analytics_error_handling(db: AsyncSession, test_user: User, auth_headers: dict):
    """Test analytics error handling."""
    # Test with invalid parameters
    response = client.get(
        "/api/analytics/messages/statistics?days=0",
        headers=auth_headers,
    )
    assert response.status_code == 422  # Validation error
    
    response = client.get(
        "/api/analytics/messages/statistics?days=1000",
        headers=auth_headers,
    )
    assert response.status_code == 422  # Validation error
