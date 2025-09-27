"""Tests for background service functionality."""

import pytest
import asyncio
from unittest.mock import AsyncMock, patch
from datetime import datetime

from app.services.background_service import BackgroundTask, BackgroundTaskService, generate_user_analytics


@pytest.mark.asyncio
async def test_background_task_creation():
    """Test background task creation."""
    async def test_function(arg1, arg2, kwarg1=None):
        return f"result_{arg1}_{arg2}_{kwarg1}"
    
    task = BackgroundTask(
        task_id="test_task_1",
        task_type="test",
        function=test_function,
        args=("arg1", "arg2"),
        kwargs={"kwarg1": "value1"},
        priority=1,
        max_retries=3,
    )
    
    assert task.task_id == "test_task_1"
    assert task.task_type == "test"
    assert task.priority == 1
    assert task.max_retries == 3
    assert task.retries == 0
    assert task.status == "pending"
    assert task.error is None
    assert task.result is None


@pytest.mark.asyncio
async def test_background_task_execution():
    """Test background task execution."""
    async def test_function(arg1, arg2):
        return f"result_{arg1}_{arg2}"
    
    task = BackgroundTask(
        task_id="test_task_1",
        task_type="test",
        function=test_function,
        args=("arg1", "arg2"),
    )
    
    result = await task.execute()
    
    assert result == "result_arg1_arg2"
    assert task.status == "completed"
    assert task.result == "result_arg1_arg2"
    assert task.started_at is not None
    assert task.completed_at is not None


@pytest.mark.asyncio
async def test_background_task_execution_failure():
    """Test background task execution with failure."""
    async def failing_function():
        raise ValueError("Test error")
    
    task = BackgroundTask(
        task_id="test_task_1",
        task_type="test",
        function=failing_function,
        max_retries=2,
    )
    
    with pytest.raises(ValueError):
        await task.execute()
    
    assert task.status == "failed"
    assert task.error == "Test error"
    assert task.retries == 2  # Should have retried 2 times


@pytest.mark.asyncio
async def test_background_task_service_operations():
    """Test background task service operations."""
    service = BackgroundTaskService()
    
    async def test_function():
        return "test_result"
    
    # Submit a task
    task_id = await service.submit_task(
        task_type="test",
        function=test_function,
        priority=1,
    )
    
    assert task_id in service.tasks
    assert len(service.task_queue) == 1
    assert service.tasks[task_id].status == "pending"
    
    # Get task status
    status = await service.get_task_status(task_id)
    assert status["task_id"] == task_id
    assert status["status"] == "pending"
    
    # Cancel task
    success = await service.cancel_task(task_id)
    assert success is True
    assert service.tasks[task_id].status == "cancelled"


@pytest.mark.asyncio
async def test_background_task_service_worker_loop():
    """Test background task service worker loop."""
    service = BackgroundTaskService()
    service.max_concurrent_tasks = 2
    
    async def test_function(delay=0.1):
        await asyncio.sleep(delay)
        return "test_result"
    
    # Submit multiple tasks
    task_ids = []
    for i in range(3):
        task_id = await service.submit_task(
            task_type="test",
            function=test_function,
            args=(0.1,),
        )
        task_ids.append(task_id)
    
    # Start service
    await service.start()
    
    # Wait for tasks to complete
    await asyncio.sleep(1)
    
    # Check that tasks were processed
    for task_id in task_ids:
        status = await service.get_task_status(task_id)
        assert status["status"] in ["completed", "running"]
    
    # Stop service
    await service.stop()


@pytest.mark.asyncio
async def test_background_task_service_cleanup():
    """Test background task service cleanup."""
    service = BackgroundTaskService()
    
    async def test_function():
        return "test_result"
    
    # Submit a task
    task_id = await service.submit_task(
        task_type="test",
        function=test_function,
    )
    
    # Manually set task as completed with old timestamp
    task = service.tasks[task_id]
    task.status = "completed"
    task.completed_at = datetime.utcnow() - timedelta(hours=25)
    
    # Run cleanup
    await service._cleanup_old_tasks()
    
    # Task should be removed
    assert task_id not in service.tasks


@pytest.mark.asyncio
async def test_generate_user_analytics():
    """Test generate_user_analytics function."""
    with patch('app.services.background_service.get_db') as mock_get_db, \
         patch('app.services.background_service.AnalyticsService') as mock_analytics_service, \
         patch('app.services.background_service.cache_service') as mock_cache_service:
        
        # Mock database session
        mock_db = AsyncMock()
        mock_get_db.return_value.__aenter__.return_value = mock_db
        
        # Mock analytics service
        mock_analytics_instance = AsyncMock()
        mock_analytics_instance.get_user_engagement_metrics.return_value = {
            "messages_sent": 10,
            "messages_received": 5,
            "total_messages": 15,
        }
        mock_analytics_service.return_value = mock_analytics_instance
        
        # Mock cache service
        mock_cache_service.set.return_value = True
        
        # Test function
        result = await generate_user_analytics(123, 30)
        
        assert result["total_messages"] == 15
        mock_analytics_instance.get_user_engagement_metrics.assert_called_once_with(123, 30)
        mock_cache_service.set.assert_called_once()


@pytest.mark.asyncio
async def test_background_task_api_endpoints():
    """Test background task API endpoints."""
    from fastapi.testclient import TestClient
    from app.main import app
    
    client = TestClient(app)
    
    # Mock authentication
    auth_headers = {"Authorization": "Bearer test_token"}
    
    with patch('app.api.tasks.routes.get_current_user') as mock_get_user, \
         patch('app.services.background_service.background_service') as mock_service:
        
        # Mock user
        mock_user = AsyncMock()
        mock_user.id = 123
        mock_get_user.return_value = mock_user
        
        # Mock background service
        mock_service.submit_task.return_value = "test_task_id"
        mock_service.get_task_status.return_value = {
            "task_id": "test_task_id",
            "status": "pending",
            "created_at": "2024-01-01T00:00:00Z",
        }
        mock_service.cancel_task.return_value = True
        mock_service.tasks = {"test_task_id": AsyncMock()}
        mock_service.task_queue = []
        mock_service.running_tasks = {}
        mock_service.max_concurrent_tasks = 5
        mock_service.is_running = True
        
        # Test schedule user analytics
        response = client.post(
            "/api/tasks/analytics/user?days=30",
            headers=auth_headers,
        )
        assert response.status_code == 202
        data = response.json()
        assert "task_id" in data
        
        # Test get task status
        response = client.get(
            "/api/tasks/test_task_id/status",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["task_id"] == "test_task_id"
        
        # Test cancel task
        response = client.delete(
            "/api/tasks/test_task_id",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert "cancelled" in data["message"]
        
        # Test get task stats
        response = client.get(
            "/api/tasks/stats",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert "total_tasks" in data
        assert "running_tasks" in data


@pytest.mark.asyncio
async def test_background_task_priority_ordering():
    """Test background task priority ordering."""
    service = BackgroundTaskService()
    
    async def test_function(priority):
        return f"result_{priority}"
    
    # Submit tasks with different priorities
    task_id_1 = await service.submit_task(
        task_type="test",
        function=test_function,
        args=(1,),
        priority=1,
    )
    
    task_id_2 = await service.submit_task(
        task_type="test",
        function=test_function,
        args=(2,),
        priority=3,
    )
    
    task_id_3 = await service.submit_task(
        task_type="test",
        function=test_function,
        args=(3,),
        priority=2,
    )
    
    # Check that tasks are ordered by priority (highest first)
    assert service.task_queue[0].priority == 3  # task_id_2
    assert service.task_queue[1].priority == 2  # task_id_3
    assert service.task_queue[2].priority == 1  # task_id_1


@pytest.mark.asyncio
async def test_background_task_retry_mechanism():
    """Test background task retry mechanism."""
    service = BackgroundTaskService()
    
    call_count = 0
    
    async def failing_function():
        nonlocal call_count
        call_count += 1
        if call_count < 3:
            raise ValueError("Temporary error")
        return "success"
    
    # Submit task with retries
    task_id = await service.submit_task(
        task_type="test",
        function=failing_function,
        max_retries=3,
    )
    
    # Execute task
    task = service.tasks[task_id]
    result = await task.execute()
    
    assert result == "success"
    assert task.status == "completed"
    assert task.retries == 2  # Should have retried 2 times
    assert call_count == 3  # Should have been called 3 times total
