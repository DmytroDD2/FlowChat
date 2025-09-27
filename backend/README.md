# FlowChat Backend API

A modern, secure, and scalable web messenger backend API built with Python FastAPI.

## Features

- **Authentication**: JWT-based authentication with refresh tokens
- **User Management**: Complete user CRUD operations with profile management
- **Real-time Messaging**: WebSocket support for real-time communication
- **File Attachments**: Secure file upload and management
- **Database**: PostgreSQL with SQLAlchemy ORM and Alembic migrations
- **Security**: Password hashing, rate limiting, and security headers
- **Testing**: Comprehensive test suite with pytest
- **Documentation**: Auto-generated API documentation with Swagger/OpenAPI

## Technology Stack

- **Framework**: FastAPI 0.104+
- **Database**: PostgreSQL with SQLAlchemy 2.0+
- **Authentication**: JWT with python-jose
- **Password Hashing**: bcrypt via passlib
- **Migrations**: Alembic
- **Testing**: pytest with async support
- **Package Management**: uv

## Quick Start

### Prerequisites

- Python 3.11+
- PostgreSQL 12+
- uv package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd flowchat-backend
   ```

2. **Install dependencies**
   ```bash
   uv sync
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   # Edit .env with your database credentials and other settings
   ```

4. **Set up the database**
   ```bash
   # Create database
   createdb flowchat_db
   
   # Run migrations
   alembic upgrade head
   ```

5. **Run the application**
   ```bash
   uv run python -m app.main
   ```

The API will be available at `http://localhost:8000`

### API Documentation

Once the server is running, you can access:
- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **OpenAPI JSON**: `http://localhost:8000/openapi.json`

## Development

### Project Structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py                 # FastAPI application entry point
│   ├── config.py              # Configuration management
│   ├── database/
│   │   ├── __init__.py
│   │   ├── base.py            # Base model class
│   │   └── connection.py      # Database connection and session
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py            # User model
│   │   └── message.py         # Message model
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── base.py            # Base schemas
│   │   ├── user.py            # User Pydantic schemas
│   │   ├── auth.py            # Authentication schemas
│   │   └── message.py         # Message schemas
│   ├── services/
│   │   ├── __init__.py
│   │   ├── database_service.py # Base database service
│   │   ├── auth_service.py     # Authentication service
│   │   └── user_service.py     # User management service
│   └── middleware/
│       ├── __init__.py
│       ├── auth.py             # Authentication middleware
│       ├── cors.py             # CORS configuration
│       └── logging.py          # Request/response logging
├── alembic/                    # Database migrations
├── tests/                      # Test suite
├── pyproject.toml             # Project configuration
├── alembic.ini                # Alembic configuration
└── README.md
```

### Running Tests

```bash
# Run all tests
uv run pytest

# Run tests with coverage
uv run pytest --cov=app --cov-report=html

# Run specific test file
uv run pytest tests/test_auth_service.py

# Run tests with verbose output
uv run pytest -v
```

### Database Migrations

```bash
# Create a new migration
alembic revision --autogenerate -m "Description of changes"

# Apply migrations
alembic upgrade head

# Rollback migration
alembic downgrade -1

# Show migration history
alembic history
```

### Code Quality

```bash
# Format code with black
uv run black app/ tests/

# Sort imports with isort
uv run isort app/ tests/

# Type checking with mypy
uv run mypy app/
```

## Configuration

The application uses environment variables for configuration. Copy `env.example` to `.env` and modify as needed:

### Required Variables

- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET_KEY`: Secret key for JWT token signing
- `JWT_ALGORITHM`: JWT algorithm (default: HS256)

### Optional Variables

- `DEBUG`: Enable debug mode (default: False)
- `HOST`: Host to bind to (default: 0.0.0.0)
- `PORT`: Port to bind to (default: 8000)
- `CORS_ORIGINS`: Allowed CORS origins
- `LOG_LEVEL`: Logging level (default: INFO)

## API Endpoints

### Authentication
- `POST /auth/login` - User login
- `POST /auth/register` - User registration
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - User logout

### Users
- `GET /users/me` - Get current user profile
- `PUT /users/me` - Update current user profile
- `GET /users` - List users (with search and pagination)
- `GET /users/{user_id}` - Get user by ID

### Messages
- `GET /messages` - List messages (with pagination)
- `POST /messages` - Send message
- `PUT /messages/{message_id}` - Edit message
- `DELETE /messages/{message_id}` - Delete message

### Health
- `GET /` - Root endpoint
- `GET /health` - Health check

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with salt for password security
- **Rate Limiting**: Protection against brute force attacks
- **CORS Protection**: Configurable cross-origin resource sharing
- **Security Headers**: XSS protection, content type sniffing prevention
- **Input Validation**: Pydantic schemas for request validation
- **SQL Injection Protection**: SQLAlchemy ORM with parameterized queries

## Error Handling

The API returns consistent error responses:

```json
{
  "success": false,
  "message": "Error description",
  "error_code": "ERROR_CODE",
  "details": {
    "field": "Additional error details"
  }
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.
