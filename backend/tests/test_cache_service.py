"""Tests for cache service functionality."""

import pytest
from unittest.mock import AsyncMock, patch
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.cache_service import CacheService, CacheKeys
from app.models.message import Message, MessageType, MessageStatus
from app.models.user import User


@pytest.mark.asyncio
async def test_cache_service_operations():
    """Test basic cache service operations."""
    cache_service = CacheService()
    
    # Mock Redis connection
    with patch('aioredis.Redis') as mock_redis:
        mock_redis_instance = AsyncMock()
        mock_redis.return_value = mock_redis_instance
        
        # Test connection
        await cache_service.connect()
        mock_redis_instance.ping.assert_called_once()
        
        # Test set operation
        mock_redis_instance.set.return_value = True
        result = await cache_service.set("test_key", "test_value", expire=300)
        assert result is True
        mock_redis_instance.set.assert_called_with("test_key", "test_value", ex=300)
        
        # Test get operation
        mock_redis_instance.get.return_value = b'"test_value"'
        result = await cache_service.get("test_key")
        assert result == "test_value"
        
        # Test delete operation
        mock_redis_instance.delete.return_value = 1
        result = await cache_service.delete("test_key")
        assert result is True
        
        # Test exists operation
        mock_redis_instance.exists.return_value = 1
        result = await cache_service.exists("test_key")
        assert result is True
        
        # Test disconnect
        await cache_service.disconnect()
        mock_redis_instance.close.assert_called_once()


@pytest.mark.asyncio
async def test_cache_keys_generation():
    """Test cache key generation."""
    # Test message cache key
    key = CacheKeys.message(123)
    assert key == "message:123"
    
    # Test user messages cache key
    key = CacheKeys.user_messages(1, 2, 1, 20)
    assert key == "user_messages:1:2:1:20"
    
    # Test message search cache key
    key = CacheKeys.message_search(1, "test query", 1, 20)
    assert key == "message_search:1:test_query_hash:1:20"
    
    # Test user unread count cache key
    key = CacheKeys.user_unread_count(123)
    assert key == "user_unread_count:123"
    
    # Test recent conversations cache key
    key = CacheKeys.recent_conversations(123, 10)
    assert key == "recent_conversations:123:10"
    
    # Test message edit history cache key
    key = CacheKeys.message_edit_history(123, 1, 20)
    assert key == "message_edit_history:123:1:20"
    
    # Test user analytics cache key
    key = CacheKeys.user_analytics(123, 30)
    assert key == "user_analytics:123:30"
    
    # Test system analytics cache key
    key = CacheKeys.system_analytics(30)
    assert key == "system_analytics:30"


@pytest.mark.asyncio
async def test_cache_service_json_serialization():
    """Test cache service JSON serialization."""
    cache_service = CacheService()
    
    with patch('aioredis.Redis') as mock_redis:
        mock_redis_instance = AsyncMock()
        mock_redis.return_value = mock_redis_instance
        
        await cache_service.connect()
        
        # Test serializing complex data
        test_data = {
            "messages": [
                {"id": 1, "content": "test", "created_at": "2024-01-01T00:00:00Z"}
            ],
            "total": 1,
            "pages": 1
        }
        
        mock_redis_instance.set.return_value = True
        result = await cache_service.set("test_key", test_data)
        assert result is True
        
        # Verify JSON serialization was called
        call_args = mock_redis_instance.set.call_args
        assert call_args[0][0] == "test_key"
        assert '"messages"' in call_args[0][1]  # JSON serialized
        
        # Test deserializing complex data
        mock_redis_instance.get.return_value = b'{"messages":[{"id":1,"content":"test"}],"total":1,"pages":1}'
        result = await cache_service.get("test_key")
        assert result == test_data


@pytest.mark.asyncio
async def test_cache_service_error_handling():
    """Test cache service error handling."""
    cache_service = CacheService()
    
    with patch('aioredis.Redis') as mock_redis:
        mock_redis_instance = AsyncMock()
        mock_redis.return_value = mock_redis_instance
        
        await cache_service.connect()
        
        # Test Redis connection error
        mock_redis_instance.get.side_effect = Exception("Redis connection error")
        result = await cache_service.get("test_key")
        assert result is None
        
        # Test Redis set error
        mock_redis_instance.set.side_effect = Exception("Redis set error")
        result = await cache_service.set("test_key", "test_value")
        assert result is False
        
        # Test Redis delete error
        mock_redis_instance.delete.side_effect = Exception("Redis delete error")
        result = await cache_service.delete("test_key")
        assert result is False


@pytest.mark.asyncio
async def test_cache_service_without_connection():
    """Test cache service operations without Redis connection."""
    cache_service = CacheService()
    # Don't call connect()
    
    # All operations should return None/False without connection
    result = await cache_service.get("test_key")
    assert result is None
    
    result = await cache_service.set("test_key", "test_value")
    assert result is False
    
    result = await cache_service.delete("test_key")
    assert result is False
    
    result = await cache_service.exists("test_key")
    assert result is False


@pytest.mark.asyncio
async def test_cache_service_pattern_deletion():
    """Test cache service pattern deletion."""
    cache_service = CacheService()
    
    with patch('aioredis.Redis') as mock_redis:
        mock_redis_instance = AsyncMock()
        mock_redis.return_value = mock_redis_instance
        
        await cache_service.connect()
        
        # Test pattern deletion
        mock_redis_instance.keys.return_value = [b"key1", b"key2", b"key3"]
        mock_redis_instance.delete.return_value = 3
        
        result = await cache_service.delete_pattern("test:*")
        assert result == 3
        
        mock_redis_instance.keys.assert_called_with("test:*")
        mock_redis_instance.delete.assert_called_with(b"key1", b"key2", b"key3")


@pytest.mark.asyncio
async def test_cache_service_ttl_operations():
    """Test cache service TTL operations."""
    cache_service = CacheService()
    
    with patch('aioredis.Redis') as mock_redis:
        mock_redis_instance = AsyncMock()
        mock_redis.return_value = mock_redis_instance
        
        await cache_service.connect()
        
        # Test expire operation
        mock_redis_instance.expire.return_value = True
        result = await cache_service.expire("test_key", 300)
        assert result is True
        
        # Test TTL operation
        mock_redis_instance.ttl.return_value = 250
        result = await cache_service.ttl("test_key")
        assert result == 250


@pytest.mark.asyncio
async def test_cache_service_string_handling():
    """Test cache service string handling."""
    cache_service = CacheService()
    
    with patch('aioredis.Redis') as mock_redis:
        mock_redis_instance = AsyncMock()
        mock_redis.return_value = mock_redis_instance
        
        await cache_service.connect()
        
        # Test string value (not JSON)
        mock_redis_instance.get.return_value = b"simple_string"
        result = await cache_service.get("test_key")
        assert result == "simple_string"
        
        # Test None value
        mock_redis_instance.get.return_value = None
        result = await cache_service.get("test_key")
        assert result is None
