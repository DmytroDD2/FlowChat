"""Database connection and session management."""

import logging
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text

from app.config import settings

logger = logging.getLogger(__name__)

# Create async engine
def get_database_url():
    """Get database URL with proper async driver."""
    url = settings.database_url
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+asyncpg://")
    elif url.startswith("sqlite://"):
        return url.replace("sqlite://", "sqlite+aiosqlite://")
    return url

engine = create_async_engine(
    get_database_url(),
    # echo=settings.debug,
    future=True,
)

# Create async session factory
AsyncSessionLocal = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

# Note: Sync engine removed as we only use async operations


async def get_async_session() -> AsyncGenerator[AsyncSession, None]:
    """Get async database session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        # Note: session.close() is automatically called by the context manager


# Alias for compatibility
get_db = get_async_session


async def init_db() -> None:
    """Initialize database tables."""
    try:
        # Import all models to ensure they are registered
        from app.models import user, message  # noqa: F401
        
        # Create all tables
        async with engine.begin() as conn:
            # Enable pgcrypto extension for gen_random_uuid() function
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS pgcrypto;"))
            
            # Import Base after models are loaded
            from app.database.base import Base
            await conn.run_sync(Base.metadata.create_all)
        
        logger.info("Database tables created successfully")
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")
        raise


async def close_db() -> None:
    """Close database connections."""
    await engine.dispose()
    logger.info("Database connections closed")
