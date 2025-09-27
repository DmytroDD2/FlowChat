"""Authentication service for JWT token management and password hashing."""

import logging
from datetime import datetime, timedelta
from typing import Optional

from fastapi import HTTPException, status
from jose import JWTError, jwt
import bcrypt
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.config import settings
from app.models.user import User
from app.schemas.auth import TokenData
from app.crud.user_crud import (
    get_user_by_email, 
    get_user_by_username, 
    create_auth_user,
    update_user_password as crud_update_user_password,
    logout_user as crud_logout_user,
    increment_failed_login_attempts,
    reset_failed_login_attempts
)

logger = logging.getLogger(__name__)

# Password hashing using bcrypt directly


class AuthExceptions:
    """Common authentication exceptions."""
    
    @staticmethod
    def unauthorized(detail: str) -> HTTPException:
        """Create 401 Unauthorized exception."""
        return HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    @staticmethod
    def forbidden(detail: str) -> HTTPException:
        """Create 403 Forbidden exception."""
        return HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail
        )
    
    @staticmethod
    def locked(detail: str) -> HTTPException:
        """Create 423 Locked exception."""
        return HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=detail
        )


class TokenUtils:
    """Token extraction and validation utilities."""
    
    @staticmethod
    def extract_bearer_token(authorization: str) -> str:
        """Extract Bearer token from Authorization header."""
        if not authorization:
            raise AuthExceptions.unauthorized("Authorization header missing")
        
        try:
            scheme, token = authorization.split(" ", 1)
            if scheme.lower() != "bearer":
                raise ValueError("Invalid authorization scheme")
            return token
        except ValueError:
            raise AuthExceptions.unauthorized("Invalid authorization header format")
    
    @staticmethod
    def validate_user_status(user: User, context: str = "access") -> None:
        """Validate user status and raise appropriate exceptions."""
        if not user.is_active:
            raise AuthExceptions.forbidden("Inactive user")
        
        if user.is_locked:
            raise AuthExceptions.locked("Account is locked due to too many failed login attempts")


class AuthService:
    """Service for authentication operations."""

    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        """Verify a password against its hash."""
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

    @staticmethod
    def get_password_hash(password: str) -> str:
        """Generate password hash."""
        # Ensure password is not longer than 72 bytes for bcrypt compatibility
        if len(password.encode('utf-8')) > 72:
            password = password[:72]
        return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

    @staticmethod
    def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
        """Create JWT access token."""
        to_encode = data.copy()
        
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(
                minutes=settings.jwt_access_token_expire_minutes
            )
        
        to_encode.update({"exp": expire, "type": "access"})
        encoded_jwt = jwt.encode(
            to_encode, 
            settings.jwt_secret_key, 
            algorithm=settings.jwt_algorithm
        )
        return encoded_jwt

    @staticmethod
    def create_refresh_token(data: dict) -> str:
        """Create JWT refresh token."""
        to_encode = data.copy()
        expire = datetime.utcnow() + timedelta(
            days=settings.jwt_refresh_token_expire_days
        )
        to_encode.update({"exp": expire, "type": "refresh"})
        encoded_jwt = jwt.encode(
            to_encode, 
            settings.jwt_secret_key, 
            algorithm=settings.jwt_algorithm
        )
        return encoded_jwt

    @staticmethod
    def verify_token(token: str, token_type: str = "access") -> Optional[TokenData]:
        """Verify and decode JWT token."""
        try:
            payload = jwt.decode(
                token, 
                settings.jwt_secret_key, 
                algorithms=[settings.jwt_algorithm]
            )
            
            # Check token type
            if payload.get("type") != token_type:
                logger.warning(f"Invalid token type: expected {token_type}")
                return None
            
            user_id: int = payload.get("user_id")
            email: str = payload.get("email")
            username: str = payload.get("username")
            
            if user_id is None or email is None or username is None:
                logger.warning("Invalid token payload")
                return None
            
            return TokenData(
                user_id=user_id,
                email=email,
                username=username
            )
        except JWTError as e:
            logger.warning(f"JWT error: {e}")
            return None

    @staticmethod
    async def authenticate_user(
        db: AsyncSession, 
        email: str, 
        password: str
    ) -> Optional[User]:
        """Authenticate user with email and password."""
        try:
            # Get user by email using CRUD
            user = await get_user_by_email(db, email)
            if not user:
                logger.warning(f"User not found: {email}")
                return None
            
            # Validate user status
            try:
                TokenUtils.validate_user_status(user, "login")
            except HTTPException:
                # Log the attempt but don't raise exception for login
                if not user.is_active:
                    logger.warning(f"Inactive user attempted login: {email}")
                if user.is_locked:
                    logger.warning(f"Locked user attempted login: {email}")
                return None
            
            # Verify password
            if not AuthService.verify_password(password, user.hashed_password):
                logger.warning(f"Invalid password for user: {email}")
                
                # Increment failed login attempts using CRUD
                await increment_failed_login_attempts(db, user)
                return None
            
            # Reset failed login attempts on successful login using CRUD
            await reset_failed_login_attempts(db, user)
            
            # Update last seen and online status
            user.last_seen = datetime.utcnow()
            user.is_online = True
            await db.commit()
            
            logger.info(f"User authenticated successfully: {email}")
            return user
            
        except Exception as e:
            logger.error(f"Authentication error for user {email}: {e}")
            return None


    @staticmethod
    async def create_user(
        db: AsyncSession, 
        email: str, 
        username: str, 
        password: str,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None
    ) -> Optional[User]:
        """Create a new user using CRUD operations."""
        return await create_auth_user(db, email, username, password, first_name, last_name)

    @staticmethod
    async def update_user_password(
        db: AsyncSession, 
        user: User, 
        new_password: str
    ) -> bool:
        """Update user password using CRUD operations."""
        return await crud_update_user_password(db, user, new_password)

    @staticmethod
    async def logout_user(db: AsyncSession, user: User) -> bool:
        """Logout user using CRUD operations."""
        return await crud_logout_user(db, user)
