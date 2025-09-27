"""FastAPI application entry point."""

import logging
import time
from contextlib import asynccontextmanager
from typing import AsyncGenerator, Any

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

# Global start time for uptime calculation
start_time = time.time()
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database.connection import init_db
from app.middleware.auth import AuthMiddleware
from app.middleware.rate_limiting import rate_limit_middleware
from app.middleware.security_headers import security_headers_middleware
from app.services.cache_service import cache_service
from app.api.auth.routes import router as auth_router
from app.api.files.routes import router as files_router
from app.api.users.routes import router as users_router
from app.api.messages.routes import router as messages_router
from app.api.websocket.routes import router as websocket_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan manager."""
    # Startup
    logging.info("Starting FlowChat API...")
    await init_db()
    logging.info("Database initialized successfully")
    
    # Initialize cache service
    try:
        await cache_service.connect()
        logging.info("Cache service initialized successfully")
    except Exception as e:
        logging.warning(f"Failed to initialize cache service: {e}")
    
    
    yield
    
    # Shutdown
    logging.info("Shutting down FlowChat API...")
    await cache_service.disconnect()


def create_app() -> FastAPI:
    """Create and configure FastAPI application."""
    
    # Configure logging
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper()),
        format=settings.log_format
    )
    
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="A modern, secure, and scalable web messenger API",
        debug=settings.debug,
        lifespan=lifespan,
    )
    
    # Add CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=settings.cors_allow_credentials,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Add custom middleware
    app.add_middleware(AuthMiddleware, exclude_paths=[
        "/",
        "/health",
        "/health/detailed",
        "/docs",
        "/redoc",
        "/openapi.json",
        "/favicon.ico",
        "/uploads",  # Allow public access to uploaded files
        "/api/auth/login",
        "/api/auth/register",
        "/api/auth/refresh",
    ])
    
    # Add security middleware
    app.middleware("http")(rate_limit_middleware)
    app.middleware("http")(security_headers_middleware)
    
    # Include API routers
    app.include_router(auth_router, prefix="/api")
    app.include_router(files_router, prefix="/api")
    app.include_router(users_router, prefix="/api")
    app.include_router(messages_router, prefix="/api")
    app.include_router(websocket_router, prefix="/api")
    
    # Mount static files for uploaded content
    app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
    
    @app.get("/")
    async def root() -> dict[str, str]:
        """Root endpoint."""
        return {
            "message": "Welcome to FlowChat API",
            "version": settings.app_version,
            "status": "healthy"
        }
    
    @app.get("/health")
    async def health_check() -> dict[str, str]:
        """Health check endpoint."""
        return {"status": "healthy", "version": settings.app_version}
    
    @app.get("/health/detailed")
    async def detailed_health_check() -> dict[str, Any]:
        """Detailed health check endpoint."""
        try:
            from app.database.connection import get_db
            
            health_status = {
                "status": "healthy",
                "timestamp": time.time(),
                "version": settings.app_version,
                "uptime": time.time() - start_time,
                "checks": {}
            }
            
            # Database health check
            try:
                async with get_db() as db:
                    await db.execute("SELECT 1")
                health_status["checks"]["database"] = {"status": "healthy"}
            except Exception as e:
                health_status["checks"]["database"] = {"status": "unhealthy", "error": str(e)}
                health_status["status"] = "degraded"
            
            # Cache health check
            try:
                await cache_service.ping()
                health_status["checks"]["cache"] = {"status": "healthy"}
            except Exception as e:
                health_status["checks"]["cache"] = {"status": "unhealthy", "error": str(e)}
                health_status["status"] = "degraded"
            
            return health_status
        except Exception as e:
            return {"status": "unhealthy", "error": str(e)}
    
    return app


# Create the application instance
app = create_app()


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        log_level=settings.log_level.lower(),
    )
