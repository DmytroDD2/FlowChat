"""Rate limiting middleware to prevent abuse."""

import logging
import time
from typing import Dict, Optional
from collections import defaultdict, deque

from fastapi import Request, HTTPException, status
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)


class RateLimiter:
    """Rate limiter using sliding window algorithm."""
    
    def __init__(self, max_requests: int = 100, window_seconds: int = 60):
        """Initialize rate limiter.
        
        Args:
            max_requests: Maximum number of requests allowed
            window_seconds: Time window in seconds
        """
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.requests: Dict[str, deque] = defaultdict(deque)
    
    def is_allowed(self, client_ip: str) -> bool:
        """Check if request is allowed for the given client IP."""
        now = time.time()
        window_start = now - self.window_seconds
        
        # Get requests for this client
        client_requests = self.requests[client_ip]
        
        # Remove old requests outside the window
        while client_requests and client_requests[0] < window_start:
            client_requests.popleft()
        
        # Check if under limit
        if len(client_requests) >= self.max_requests:
            return False
        
        # Add current request
        client_requests.append(now)
        return True
    
    def get_retry_after(self, client_ip: str) -> int:
        """Get seconds until the next request is allowed."""
        client_requests = self.requests[client_ip]
        if not client_requests:
            return 0
        
        oldest_request = client_requests[0]
        return int(self.window_seconds - (time.time() - oldest_request)) + 1


# Global rate limiters for different endpoints
auth_rate_limiter = RateLimiter(max_requests=5, window_seconds=300)  # 5 requests per 5 minutes
general_rate_limiter = RateLimiter(max_requests=100, window_seconds=60)  # 100 requests per minute
strict_rate_limiter = RateLimiter(max_requests=3, window_seconds=60)  # 3 requests per minute for sensitive operations


async def rate_limit_middleware(request: Request, call_next):
    """Rate limiting middleware."""
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    
    # Choose appropriate rate limiter based on endpoint
    if path.startswith("/auth/login") or path.startswith("/auth/register"):
        rate_limiter = auth_rate_limiter
    elif path.startswith("/auth/forgot-password") or path.startswith("/auth/reset-password"):
        rate_limiter = strict_rate_limiter
    else:
        rate_limiter = general_rate_limiter
    
    # Check rate limit
    if not rate_limiter.is_allowed(client_ip):
        retry_after = rate_limiter.get_retry_after(client_ip)
        
        logger.warning(f"Rate limit exceeded for IP {client_ip} on path {path}")
        
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={
                "detail": "Rate limit exceeded. Please try again later.",
                "retry_after": retry_after
            },
            headers={"Retry-After": str(retry_after)}
        )
    
    # Process request
    response = await call_next(request)
    
    # Add rate limit headers
    response.headers["X-RateLimit-Limit"] = str(rate_limiter.max_requests)
    response.headers["X-RateLimit-Window"] = str(rate_limiter.window_seconds)
    
    return response
