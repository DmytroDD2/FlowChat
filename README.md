# FlowChat Messenger Application

A modern, secure, and scalable web messenger application built with React/TypeScript frontend and Python FastAPI backend.

## Technology Stack

- **Frontend**: React 18+ with TypeScript, TailwindCSS, Bun package manager
- **Backend**: Python 3.11+ with FastAPI, PostgreSQL, uv package manager
- **Real-time**: WebSockets for messaging
- **Development**: Docker and Docker Compose

## Quick Start

### Prerequisites

- Docker 20.10+
- Docker Compose 2.0+

### Development Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd FlowChat
   ```

2. **Start the development environment**
   ```bash
   docker compose -f docker-compose.yml up -d
   ```
   
   The backend will automatically run database migrations and start the server.

3. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs
   - Database: localhost:5432
   - Redis: localhost:6379

## Development Commands

### Basic Operations

```bash
# Start all services
docker compose -f docker-compose.yml up -d

# Stop all services
docker compose -f docker-compose.yml down

# View logs
docker compose -f docker-compose.yml logs -f

# View logs for specific service
docker compose -f docker-compose.yml logs -f backend
docker compose -f docker-compose.yml logs -f frontend

# Check service status
docker compose -f docker-compose.yml ps
```

### Database Operations

```bash
# Note: Migrations run automatically when starting the backend container

# Create new migration
docker compose -f docker-compose.yml exec backend alembic revision --autogenerate -m "Description"

# Rollback migration
docker compose -f docker-compose.yml exec backend alembic downgrade -1

# Manually run migrations (if needed)
docker compose -f docker-compose.yml exec backend alembic upgrade head

# Access database shell
docker compose -f docker-compose.yml exec postgres psql -U flowchat_user -d flowchat_db
```

### Testing

```bash
# Run backend tests
docker compose -f docker-compose.yml exec backend pytest

# Run frontend tests
docker compose -f docker-compose.yml exec frontend bun test

# Run all tests
docker compose -f docker-compose.yml exec backend pytest && docker compose -f docker-compose.yml exec frontend bun test
```

### Development Tools

```bash
# Access backend shell
docker compose -f docker-compose.yml exec backend bash

# Access frontend shell
docker compose -f docker-compose.yml exec frontend sh

# Install new backend dependency
docker compose -f docker-compose.yml exec backend uv add package-name

# Install new frontend dependency
docker compose -f docker-compose.yml exec frontend bun add package-name
```

## Project Structure

```
FlowChat/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── services/       # API services
│   │   ├── types/          # TypeScript type definitions
│   │   └── utils/          # Utility functions
│   ├── Dockerfile.frontend # Frontend Docker configuration
│   └── package.json
├── backend/                 # Python FastAPI backend
│   ├── app/
│   │   ├── api/            # API route handlers
│   │   ├── models/         # Database models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── services/       # Business logic services
│   │   └── crud/           # Database operations
│   ├── Dockerfile.backend  # Backend Docker configuration
│   └── pyproject.toml
├── docker-compose.yml      # Docker Compose configuration
└── README.md
```

## Environment Variables

The application uses environment variables defined in the Docker Compose file. Key variables include:

- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET_KEY`: Secret key for JWT tokens
- `REDIS_URL`: Redis connection string
- `CORS_ORIGINS`: Allowed CORS origins
- `DEBUG`: Enable debug mode

## Features

- User registration and authentication
- Real-time one-on-one messaging
- File attachments with security validation
- Message editing and deletion
- Online/offline status indicators
- Responsive design for desktop and mobile
- Message history with pagination
- User profile management

## API Documentation

Once the backend is running, you can access the interactive API documentation at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Troubleshooting

### Common Issues

**Services won't start:**
```bash
# Check logs
docker compose -f docker-compose.yml logs

# Check if ports are available
netstat -tulpn | grep :5173
netstat -tulpn | grep :8000
```

**Database connection issues:**
```bash
# Check database logs
docker compose -f docker-compose.yml logs postgres

# Test database connection
docker compose -f docker-compose.yml exec postgres psql -U flowchat_user -d flowchat_db -c "SELECT 1;"
```

**Frontend not loading:**
```bash
# Check frontend logs
docker compose -f docker-compose.yml logs frontend

# Rebuild frontend container
docker compose -f docker-compose.yml up --build frontend
```

### Clean Up

```bash
# Stop and remove all containers, networks, and volumes
docker compose -f docker-compose.yml down -v

# Remove unused Docker resources
docker system prune -f
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests to ensure everything works
5. Submit a pull request

## License

This project is licensed under the MIT License.
