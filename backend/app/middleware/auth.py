"""Authentication middleware."""

import logging
from typing import Optional

from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.database.connection import AsyncSessionLocal
from app.models.user import User
from app.services.auth_service import AuthService, AuthExceptions, TokenUtils
from app.crud.user_crud import get_user_by_email

logger = logging.getLogger(__name__)


class AuthMiddleware(BaseHTTPMiddleware):
    """Authentication middleware for JWT token validation and user fetching."""

    def __init__(self, app, exclude_paths: Optional[list] = None):
        """Initialize auth middleware."""
        super().__init__(app)
        self.exclude_paths = exclude_paths or [
            "/",
            "/health",
            "/health/detailed",
            "/docs",
            "/redoc",
            "/openapi.json",
            "/favicon.ico",
            "/auth/login",
            "/auth/register",
            "/auth/refresh",
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/refresh",
            "/api/users/search",
        ]

    async def dispatch(self, request: Request, call_next):
        """Process request through authentication middleware."""
        # Skip authentication for excluded paths (handle trailing slashes and subpaths)
        path = request.url.path.rstrip('/')
        logger.debug(f"Checking path: {path} against exclude_paths: {self.exclude_paths}")
        
        # Check for exact matches
        if path in self.exclude_paths or request.url.path in self.exclude_paths:
            logger.debug(f"Path {path} is excluded from authentication (exact match)")
            return await call_next(request)
        
        # Check for subpath matches (e.g., /uploads matches /uploads/image/...)
        for exclude_path in self.exclude_paths:
            if path.startswith(exclude_path + '/') or path == exclude_path:
                logger.debug(f"Path {path} is excluded from authentication (subpath match with {exclude_path})")
                return await call_next(request)

        # Skip authentication for OPTIONS requests (CORS preflight)
        if request.method == "OPTIONS":
            return await call_next(request)

        # Extract Bearer token
        authorization: str = request.headers.get("Authorization")
        try:
            token = TokenUtils.extract_bearer_token(authorization)
        except HTTPException as e:
            logger.debug(f"Token extraction failed for {request.url.path}: {e.detail}")
            return JSONResponse(
                status_code=401,
                content={"detail": e.detail},
                headers={"WWW-Authenticate": "Bearer"}
            )

        # Verify token
        try:
            token_data = AuthService.verify_token(token)
            if not token_data:
                logger.debug(f"Invalid token for {request.url.path}")
                return JSONResponse(
                    status_code=401,
                    content={"detail": "Invalid or expired token"},
                    headers={"WWW-Authenticate": "Bearer"}
                )
        except Exception as e:
            logger.debug(f"Token verification failed for {request.url.path}: {e}")
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid or expired token"},
                headers={"WWW-Authenticate": "Bearer"}
            )

        # Fetch full User object from database
        try:
            async with AsyncSessionLocal() as db:
                user = await get_user_by_email(db, email=token_data.email)
                if not user:
                    logger.debug(f"User not found in database: {token_data.email}")
                    return JSONResponse(
                        status_code=401,
                        content={"detail": "User not found"},
                        headers={"WWW-Authenticate": "Bearer"}
                    )
                
                # Validate user status
                try:
                    TokenUtils.validate_user_status(user, "access")
                except HTTPException as e:
                    logger.debug(f"User status validation failed: {e.detail}")
                    return JSONResponse(
                        status_code=401,
                        content={"detail": e.detail},
                        headers={"WWW-Authenticate": "Bearer"}
                    )
                
                # Store full User object and basic info in request state
                request.state.current_user = user
                request.state.user_id = user.id
                request.state.user_email = user.email
                request.state.user_username = user.username
                
                logger.debug(f"User {user.email} authenticated for {request.url.path}")
                
        except Exception as e:
            logger.error(f"Error fetching user in middleware: {e}")
            return JSONResponse(
                status_code=500,
                content={"detail": "Internal server error during authentication"}
            )

        return await call_next(request)


class OptionalAuthMiddleware(BaseHTTPMiddleware):
    """Optional authentication middleware that doesn't require authentication."""

    async def dispatch(self, request: Request, call_next):
        """Process request through optional authentication middleware."""
        # Get authorization header
        authorization: str = request.headers.get("Authorization")
        
        if authorization:
            try:
                token = TokenUtils.extract_bearer_token(authorization)
                token_data = AuthService.verify_token(token)
                if token_data:
                    # Add user info to request state
                    request.state.user_id = token_data.user_id
                    request.state.user_email = token_data.email
                    request.state.user_username = token_data.username
                    logger.debug(f"User {token_data.email} authenticated for {request.url.path}")
            except Exception as e:
                logger.debug(f"Optional auth failed for {request.url.path}: {e}")

        return await call_next(request)


def get_current_user_id(request: Request) -> int:
    """Get current user ID from request state."""
    if not hasattr(request.state, "user_id"):
        raise AuthExceptions.unauthorized("User not authenticated")
    return request.state.user_id


def get_current_user_email(request: Request) -> str:
    """Get current user email from request state."""
    if not hasattr(request.state, "user_email"):
        raise AuthExceptions.unauthorized("User not authenticated")
    return request.state.user_email


def get_current_user_username(request: Request) -> str:
    """Get current user username from request state."""
    if not hasattr(request.state, "user_username"):
        raise AuthExceptions.unauthorized("User not authenticated")
    return request.state.user_username


def get_optional_user_id(request: Request) -> Optional[int]:
    """Get optional user ID from request state."""
    return getattr(request.state, "user_id", None)


def get_optional_user_email(request: Request) -> Optional[str]:
    """Get optional user email from request state."""
    return getattr(request.state, "user_email", None)


def get_optional_user_username(request: Request) -> Optional[str]:
    """Get optional user username from request state."""
    return getattr(request.state, "user_username", None)
