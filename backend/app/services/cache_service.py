"""Redis cache service for performance optimization."""

import json
import logging
from typing import Any, Optional, Union
from datetime import timedelta

import redis.asyncio as redis
from redis.asyncio import Redis

from app.config import settings

logger = logging.getLogger(__name__)


class CacheService:
    """Redis cache service for caching frequently accessed data."""

    def __init__(self) -> None:
        """Initialize cache service."""
        self.redis: Optional[Redis] = None
        self._connection_pool: Optional[redis.ConnectionPool] = None

    async def connect(self) -> None:
        """Connect to Redis."""
        try:
            self._connection_pool = redis.ConnectionPool.from_url(
                settings.redis_url,
                max_connections=20,
                retry_on_timeout=True,
            )
            self.redis = redis.Redis(connection_pool=self._connection_pool)
            
            # Test connection
            await self.redis.ping()
            logger.info("Connected to Redis successfully")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            raise

    async def disconnect(self) -> None:
        """Disconnect from Redis."""
        if self.redis:
            await self.redis.aclose()
        if self._connection_pool:
            await self._connection_pool.aclose()
        logger.info("Disconnected from Redis")

    async def get(self, key: str) -> Optional[Any]:
        """Get value from cache."""
        if not self.redis:
            return None
        
        try:
            value = await self.redis.get(key)
            if value is None:
                return None
            
            # Try to deserialize JSON
            try:
                return json.loads(value)
            except (json.JSONDecodeError, TypeError):
                # Return as string if not JSON
                return value.decode('utf-8')
        except Exception as e:
            logger.error(f"Error getting cache key {key}: {e}")
            return None

    async def set(
        self,
        key: str,
        value: Any,
        expire: Optional[Union[int, timedelta]] = None,
    ) -> bool:
        """Set value in cache."""
        if not self.redis:
            return False
        
        try:
            # Serialize value to JSON if it's not a string
            if isinstance(value, str):
                serialized_value = value
            else:
                serialized_value = json.dumps(value, default=str)
            
            await self.redis.set(key, serialized_value, ex=expire)
            return True
        except Exception as e:
            logger.error(f"Error setting cache key {key}: {e}")
            return False

    async def delete(self, key: str) -> bool:
        """Delete key from cache."""
        if not self.redis:
            return False
        
        try:
            result = await self.redis.delete(key)
            return result > 0
        except Exception as e:
            logger.error(f"Error deleting cache key {key}: {e}")
            return False

    async def delete_pattern(self, pattern: str) -> int:
        """Delete all keys matching pattern."""
        if not self.redis:
            return 0
        
        try:
            keys = await self.redis.keys(pattern)
            if keys:
                return await self.redis.delete(*keys)
            return 0
        except Exception as e:
            logger.error(f"Error deleting cache pattern {pattern}: {e}")
            return 0

    async def exists(self, key: str) -> bool:
        """Check if key exists in cache."""
        if not self.redis:
            return False
        
        try:
            result = await self.redis.exists(key)
            return result > 0
        except Exception as e:
            logger.error(f"Error checking cache key {key}: {e}")
            return False

    async def expire(self, key: str, seconds: int) -> bool:
        """Set expiration for key."""
        if not self.redis:
            return False
        
        try:
            result = await self.redis.expire(key, seconds)
            return result
        except Exception as e:
            logger.error(f"Error setting expiration for key {key}: {e}")
            return False

    async def ttl(self, key: str) -> int:
        """Get time to live for key."""
        if not self.redis:
            return -1
        
        try:
            return await self.redis.ttl(key)
        except Exception as e:
            logger.error(f"Error getting TTL for key {key}: {e}")
            return -1

    def _generate_key(self, prefix: str, *args: str) -> str:
        """Generate cache key from prefix and arguments."""
        return f"{prefix}:{':'.join(str(arg) for arg in args)}"


# Global cache service instance
cache_service = CacheService()


# Cache key generators
class CacheKeys:
    """Cache key generators for different data types."""
    
    @staticmethod
    def message(message_id: int) -> str:
        """Generate cache key for message."""
        return f"message:{message_id}"
    
    @staticmethod
    def user_messages(user_id: int, other_user_id: int, page: int, size: int) -> str:
        """Generate cache key for user messages."""
        return f"user_messages:{user_id}:{other_user_id}:{page}:{size}"
    
    @staticmethod
    def message_search(user_id: int, query: str, page: int, size: int) -> str:
        """Generate cache key for message search."""
        return f"message_search:{user_id}:{hash(query)}:{page}:{size}"
    
    @staticmethod
    def user_unread_count(user_id: int) -> str:
        """Generate cache key for user unread count."""
        return f"user_unread_count:{user_id}"
    
    @staticmethod
    def recent_conversations(user_id: int, limit: int) -> str:
        """Generate cache key for recent conversations."""
        return f"recent_conversations:{user_id}:{limit}"
    
    @staticmethod
    def message_edit_history(message_id: int, page: int, size: int) -> str:
        """Generate cache key for message edit history."""
        return f"message_edit_history:{message_id}:{page}:{size}"
    
    @staticmethod
    def user_analytics(user_id: int, days: int) -> str:
        """Generate cache key for user analytics."""
        return f"user_analytics:{user_id}:{days}"
    
    @staticmethod
    def system_analytics(days: int) -> str:
        """Generate cache key for system analytics."""
        return f"system_analytics:{days}"


# Cache decorator
def cache_result(
    key_func: callable,
    expire: int = 300,  # 5 minutes default
    prefix: str = "cache",
):
    """Decorator to cache function results."""
    def decorator(func):
        async def wrapper(*args, **kwargs):
            # Generate cache key
            cache_key = f"{prefix}:{key_func(*args, **kwargs)}"
            
            # Try to get from cache
            cached_result = await cache_service.get(cache_key)
            if cached_result is not None:
                logger.debug(f"Cache hit for key: {cache_key}")
                return cached_result
            
            # Execute function
            result = await func(*args, **kwargs)
            
            # Cache result
            await cache_service.set(cache_key, result, expire=expire)
            logger.debug(f"Cached result for key: {cache_key}")
            
            return result
        return wrapper
    return decorator
