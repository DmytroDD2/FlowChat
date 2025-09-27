"""Security headers middleware."""

import logging
from fastapi import Request
from fastapi.responses import Response

logger = logging.getLogger(__name__)


async def security_headers_middleware(request: Request, call_next):
    """Add security headers to all responses."""
    response = await call_next(request)
    
    # Skip security headers for static files to allow CORS
    if request.url.path.startswith("/uploads/"):
        return response
    
    # Security headers
    security_headers = {
        # Prevent clickjacking
        "X-Frame-Options": "DENY",
        
        # Prevent MIME type sniffing
        "X-Content-Type-Options": "nosniff",
        
        # Enable XSS protection
        "X-XSS-Protection": "1; mode=block",
        
        # Referrer policy
        "Referrer-Policy": "strict-origin-when-cross-origin",
        
        # Content Security Policy
        "Content-Security-Policy": (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "img-src 'self' data: https:; "
            "font-src 'self' data: https://cdn.jsdelivr.net; "
            "connect-src 'self' ws: wss:; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self'"
        ),
        
        # Permissions Policy
        "Permissions-Policy": (
            "camera=(), "
            "microphone=(), "
            "geolocation=(), "
            "interest-cohort=()"
        ),
        
        # Strict Transport Security (only for HTTPS)
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
        
        # Cross-Origin Embedder Policy
        "Cross-Origin-Embedder-Policy": "require-corp",
        
        # Cross-Origin Opener Policy (relaxed for development)
        "Cross-Origin-Opener-Policy": "unsafe-none",
        
        # Cross-Origin Resource Policy
        "Cross-Origin-Resource-Policy": "same-origin",
        
        # Remove server information
        "Server": "FlowChat",
        
        # Cache control for sensitive endpoints
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma": "no-cache",
        "Expires": "0"
    }
    
    # Add headers to response
    for header, value in security_headers.items():
        response.headers[header] = value
    
    # Add CORS headers for API endpoints
    if request.url.path.startswith("/api/"):
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, PATCH, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Accept, Accept-Language, Content-Language, Content-Type, Authorization, X-Requested-With, Origin, Access-Control-Request-Method, Access-Control-Request-Headers"
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Max-Age"] = "86400"
    
    return response
