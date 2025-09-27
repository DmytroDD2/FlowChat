"""Authentication dependencies for API endpoints."""

import logging
from typing import Optional

from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.models.user import User
from app.services.auth_service import AuthExceptions

logger = logging.getLogger(__name__)

# HTTP Bearer token scheme
security = HTTPBearer()


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> User:
    """Get current authenticated user from request state (set by middleware)."""
    if not hasattr(request.state, "current_user"):
        raise AuthExceptions.unauthorized("User not authenticated")
    return request.state.current_user


async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """Get current active user (additional check for active status)."""
    if not current_user.is_active:
        raise AuthExceptions.forbidden("Inactive user")
    return current_user


async def get_current_verified_user(
    current_user: User = Depends(get_current_active_user)
) -> User:
    """Get current verified user (email verified)."""
    if not current_user.is_verified:
        raise AuthExceptions.forbidden("Email not verified")
    return current_user


def get_optional_current_user(request: Request) -> Optional[User]:
    """Get current user if authenticated, otherwise return None."""
    if not hasattr(request.state, "current_user"):
        return None
    return request.state.current_user
