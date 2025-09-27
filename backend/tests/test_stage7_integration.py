"""
Stage 7: Integration & Testing - Backend Integration Tests
Tests complete backend functionality, performance, and security
"""

import pytest
import asyncio
import json
import time
from typing import Dict, List, Any
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession
from httpx import AsyncClient

from app.main import app
from app.database.connection import get_db
from app.models.user import User
from app.models.message import Message
from app.services.auth_service import AuthService
from app.services.message_service import MessageService
from app.services.websocket_service import WebSocketService
from app.api.websocket.connection_manager import connection_manager


class TestStage7Integration:
    """Comprehensive integration tests for Stage 7"""

    @pytest.fixture
    async def test_client(self):
        """Create test client with database session"""
        with TestClient(app) as client:
            yield client

    @pytest.fixture
    async def async_client(self):
        """Create async test client"""
        async with AsyncClient(app=app, base_url="http://test") as client:
            yield client

    @pytest.fixture
    async def test_users(self, test_client):
        """Create test users for integration tests"""
        users = []
        
        # Create user 1
        response = test_client.post("/api/auth/register", json={
            "username": "integration_user1",
            "email": "integration1@example.com",
            "password": "testpassword123"
        })
        assert response.status_code == 201
        user1_data = response.json()
        users.append(user1_data)
        
        # Create user 2
        response = test_client.post("/api/auth/register", json={
            "username": "integration_user2",
            "email": "integration2@example.com",
            "password": "testpassword123"
        })
        assert response.status_code == 201
        user2_data = response.json()
        users.append(user2_data)
        
        return users

    @pytest.fixture
    async def authenticated_headers(self, test_client, test_users):
        """Get authentication headers for test users"""
        headers = {}
        
        for i, user in enumerate(test_users):
            response = test_client.post("/api/auth/login", data={
                "username": user["user"]["email"],
                "password": "testpassword123"
            })
            assert response.status_code == 200
            token_data = response.json()
            headers[f"user_{i+1}"] = {
                "Authorization": f"Bearer {token_data['access_token']}"
            }
        
        return headers

    async def test_complete_messaging_workflow(self, test_client, test_users, authenticated_headers):
        """Test complete messaging workflow between users"""
        user1_headers = authenticated_headers["user_1"]
        user2_headers = authenticated_headers["user_2"]
        
        # User 1 sends message to User 2
        message_data = {
            "content": "Hello from integration test!",
            "receiver_id": test_users[1]["user"]["id"],
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        message = response.json()
        assert message["content"] == "Hello from integration test!"
        assert message["sender_id"] == test_users[0]["user"]["id"]
        assert message["receiver_id"] == test_users[1]["user"]["id"]
        
        # User 2 retrieves messages
        response = test_client.get(
            f"/api/messages/?receiver_id={test_users[0]['user']['id']}",
            headers=user2_headers
        )
        assert response.status_code == 200
        messages = response.json()
        assert len(messages["items"]) == 1
        assert messages["items"][0]["content"] == "Hello from integration test!"
        
        # User 2 replies
        reply_data = {
            "content": "Hello back from integration test!",
            "receiver_id": test_users[0]["user"]["id"],
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=reply_data,
            headers=user2_headers
        )
        assert response.status_code == 201
        
        # User 1 retrieves conversation
        response = test_client.get(
            f"/api/messages/?receiver_id={test_users[1]['user']['id']}",
            headers=user1_headers
        )
        assert response.status_code == 200
        messages = response.json()
        assert len(messages["items"]) == 2

    async def test_message_editing_workflow(self, test_client, test_users, authenticated_headers):
        """Test message editing workflow"""
        user1_headers = authenticated_headers["user_1"]
        
        # Send initial message
        message_data = {
            "content": "Original message content",
            "receiver_id": test_users[1]["user"]["id"],
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        message = response.json()
        message_id = message["id"]
        
        # Edit the message
        edit_data = {
            "content": "Edited message content"
        }
        
        response = test_client.put(
            f"/api/messages/{message_id}",
            json=edit_data,
            headers=user1_headers
        )
        assert response.status_code == 200
        edited_message = response.json()
        assert edited_message["content"] == "Edited message content"
        assert edited_message["is_edited"] is True
        
        # Verify edit history
        response = test_client.get(
            f"/api/messages/{message_id}/history",
            headers=user1_headers
        )
        assert response.status_code == 200
        history = response.json()
        assert len(history) == 2  # Original + edited
        assert history[0]["content"] == "Edited message content"
        assert history[1]["content"] == "Original message content"

    async def test_message_deletion_workflow(self, test_client, test_users, authenticated_headers):
        """Test message deletion workflow"""
        user1_headers = authenticated_headers["user_1"]
        
        # Send message
        message_data = {
            "content": "Message to be deleted",
            "receiver_id": test_users[1]["user"]["id"],
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        message = response.json()
        message_id = message["id"]
        
        # Delete the message
        response = test_client.delete(
            f"/api/messages/{message_id}",
            headers=user1_headers
        )
        assert response.status_code == 200
        
        # Verify message is soft deleted
        response = test_client.get(
            f"/api/messages/{message_id}",
            headers=user1_headers
        )
        assert response.status_code == 404  # Should not be found

    async def test_user_discovery_workflow(self, test_client, test_users, authenticated_headers):
        """Test user discovery and contact management"""
        user1_headers = authenticated_headers["user_1"]
        
        # Search for users
        response = test_client.get(
            "/api/users/search?query=integration",
            headers=user1_headers
        )
        assert response.status_code == 200
        search_results = response.json()
        assert len(search_results["items"]) >= 2
        
        # Get user profile
        user2_id = test_users[1]["user"]["id"]
        response = test_client.get(
            f"/api/users/{user2_id}/profile",
            headers=user1_headers
        )
        assert response.status_code == 200
        profile = response.json()
        assert profile["username"] == "integration_user2"

    async def test_file_upload_workflow(self, test_client, test_users, authenticated_headers):
        """Test file upload workflow"""
        user1_headers = authenticated_headers["user_1"]
        
        # Create test file
        test_file_content = b"Test file content for integration test"
        
        # Upload file
        files = {"file": ("test_file.txt", test_file_content, "text/plain")}
        data = {
            "receiver_id": test_users[1]["user"]["id"],
            "message_type": "file"
        }
        
        response = test_client.post(
            "/api/files/upload",
            files=files,
            data=data,
            headers=user1_headers
        )
        assert response.status_code == 201
        file_data = response.json()
        assert file_data["filename"] == "test_file.txt"
        assert file_data["file_size"] == len(test_file_content)
        
        # Send file as message
        message_data = {
            "content": "Here's a test file",
            "receiver_id": test_users[1]["user"]["id"],
            "message_type": "file",
            "file_id": file_data["id"]
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        message = response.json()
        assert message["message_type"] == "file"
        assert message["file_id"] == file_data["id"]

    async def test_websocket_integration(self, async_client, test_users, authenticated_headers):
        """Test WebSocket integration"""
        user1_token = authenticated_headers["user_1"]["Authorization"].split(" ")[1]
        user1_id = test_users[0]["user"]["id"]
        
        # Connect to WebSocket
        async with async_client.websocket_connect(
            f"/ws/connect?token={user1_id}"  # Simplified token for testing
        ) as websocket:
            # Send a message via WebSocket
            message_data = {
                "type": "message",
                "data": {
                    "content": "WebSocket test message",
                    "receiver_id": test_users[1]["user"]["id"],
                    "message_type": "text"
                }
            }
            
            await websocket.send_text(json.dumps(message_data))
            
            # Receive response
            response = await websocket.receive_text()
            response_data = json.loads(response)
            
            assert response_data["type"] == "message"
            assert response_data["data"]["content"] == "WebSocket test message"

    async def test_concurrent_users_performance(self, test_client, authenticated_headers):
        """Test system performance with concurrent users"""
        # Create multiple concurrent requests
        tasks = []
        
        async def send_message_request():
            message_data = {
                "content": f"Concurrent message {time.time()}",
                "receiver_id": "test_receiver",
                "message_type": "text"
            }
            response = test_client.post(
                "/api/messages/",
                json=message_data,
                headers=authenticated_headers["user_1"]
            )
            return response.status_code
        
        # Send 50 concurrent requests
        start_time = time.time()
        
        for _ in range(50):
            tasks.append(send_message_request())
        
        # Wait for all requests to complete
        results = await asyncio.gather(*tasks, return_exceptions=True)
        end_time = time.time()
        
        # Check performance
        total_time = end_time - start_time
        assert total_time < 10  # Should complete within 10 seconds
        
        # Check that most requests succeeded
        successful_requests = sum(1 for result in results if result == 201)
        assert successful_requests >= 45  # At least 90% success rate

    async def test_database_performance(self, test_client, authenticated_headers):
        """Test database performance with large datasets"""
        user1_headers = authenticated_headers["user_1"]
        
        # Create many messages
        start_time = time.time()
        
        for i in range(100):
            message_data = {
                "content": f"Performance test message {i}",
                "receiver_id": "test_receiver",
                "message_type": "text"
            }
            
            response = test_client.post(
                "/api/messages/",
                json=message_data,
                headers=user1_headers
            )
            assert response.status_code == 201
        
        creation_time = time.time() - start_time
        assert creation_time < 30  # Should create 100 messages within 30 seconds
        
        # Test message retrieval performance
        start_time = time.time()
        
        response = test_client.get(
            "/api/messages/?page=1&size=100",
            headers=user1_headers
        )
        
        retrieval_time = time.time() - start_time
        assert response.status_code == 200
        assert retrieval_time < 2  # Should retrieve 100 messages within 2 seconds

    async def test_security_validation(self, test_client, authenticated_headers):
        """Test security validation and protection"""
        user1_headers = authenticated_headers["user_1"]
        
        # Test SQL injection protection
        malicious_content = "'; DROP TABLE users; --"
        message_data = {
            "content": malicious_content,
            "receiver_id": "test_receiver",
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201  # Should handle gracefully
        
        # Test XSS protection
        xss_content = "<script>alert('XSS')</script>"
        message_data = {
            "content": xss_content,
            "receiver_id": "test_receiver",
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        
        # Retrieve the message and verify XSS is sanitized
        message_id = response.json()["id"]
        response = test_client.get(
            f"/api/messages/{message_id}",
            headers=user1_headers
        )
        assert response.status_code == 200
        message = response.json()
        assert "<script>" not in message["content"]  # XSS should be sanitized

    async def test_rate_limiting(self, test_client, authenticated_headers):
        """Test rate limiting functionality"""
        user1_headers = authenticated_headers["user_1"]
        
        # Send many requests rapidly
        start_time = time.time()
        responses = []
        
        for i in range(100):
            message_data = {
                "content": f"Rate limit test {i}",
                "receiver_id": "test_receiver",
                "message_type": "text"
            }
            
            response = test_client.post(
                "/api/messages/",
                json=message_data,
                headers=user1_headers
            )
            responses.append(response.status_code)
            
            if response.status_code == 429:  # Rate limited
                break
        
        # Should eventually hit rate limit
        assert 429 in responses
        
        # Wait for rate limit to reset and try again
        await asyncio.sleep(2)
        
        response = test_client.post(
            "/api/messages/",
            json={
                "content": "After rate limit reset",
                "receiver_id": "test_receiver",
                "message_type": "text"
            },
            headers=user1_headers
        )
        assert response.status_code == 201  # Should work after reset

    async def test_error_handling(self, test_client, authenticated_headers):
        """Test comprehensive error handling"""
        user1_headers = authenticated_headers["user_1"]
        
        # Test invalid message data
        invalid_data = {
            "content": "",  # Empty content
            "receiver_id": "invalid_id",
            "message_type": "invalid_type"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=invalid_data,
            headers=user1_headers
        )
        assert response.status_code == 422  # Validation error
        
        # Test unauthorized access
        response = test_client.get(
            "/api/messages/",
            headers={"Authorization": "Bearer invalid_token"}
        )
        assert response.status_code == 401
        
        # Test non-existent resource
        response = test_client.get(
            "/api/messages/999999",
            headers=user1_headers
        )
        assert response.status_code == 404

    async def test_data_consistency(self, test_client, test_users, authenticated_headers):
        """Test data consistency across operations"""
        user1_headers = authenticated_headers["user_1"]
        user2_headers = authenticated_headers["user_2"]
        
        # Send message
        message_data = {
            "content": "Consistency test message",
            "receiver_id": test_users[1]["user"]["id"],
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        message = response.json()
        message_id = message["id"]
        
        # Verify message appears in sender's conversation
        response = test_client.get(
            f"/api/messages/?receiver_id={test_users[1]['user']['id']}",
            headers=user1_headers
        )
        assert response.status_code == 200
        sender_messages = response.json()["items"]
        assert any(msg["id"] == message_id for msg in sender_messages)
        
        # Verify message appears in receiver's conversation
        response = test_client.get(
            f"/api/messages/?receiver_id={test_users[0]['user']['id']}",
            headers=user2_headers
        )
        assert response.status_code == 200
        receiver_messages = response.json()["items"]
        assert any(msg["id"] == message_id for msg in receiver_messages)
        
        # Edit message
        edit_data = {"content": "Edited consistency test message"}
        response = test_client.put(
            f"/api/messages/{message_id}",
            json=edit_data,
            headers=user1_headers
        )
        assert response.status_code == 200
        
        # Verify edit appears in both conversations
        response = test_client.get(
            f"/api/messages/?receiver_id={test_users[1]['user']['id']}",
            headers=user1_headers
        )
        sender_messages = response.json()["items"]
        edited_message = next(msg for msg in sender_messages if msg["id"] == message_id)
        assert edited_message["content"] == "Edited consistency test message"
        assert edited_message["is_edited"] is True

    async def test_system_resilience(self, test_client, authenticated_headers):
        """Test system resilience under various conditions"""
        user1_headers = authenticated_headers["user_1"]
        
        # Test with very large message content
        large_content = "A" * 10000  # 10KB message
        message_data = {
            "content": large_content,
            "receiver_id": "test_receiver",
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        
        # Test with special characters
        special_content = "Special chars: @#$%^&*()_+-=[]{}|;:,.<>?/\\"
        message_data = {
            "content": special_content,
            "receiver_id": "test_receiver",
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201
        
        # Test with unicode characters
        unicode_content = "Unicode: 🚀💻🎉中文日本語한국어"
        message_data = {
            "content": unicode_content,
            "receiver_id": "test_receiver",
            "message_type": "text"
        }
        
        response = test_client.post(
            "/api/messages/",
            json=message_data,
            headers=user1_headers
        )
        assert response.status_code == 201


class TestPerformanceBenchmarks:
    """Performance benchmark tests"""
    
    @pytest.mark.performance
    async def test_api_response_times(self, test_client, authenticated_headers):
        """Test API response times meet performance requirements"""
        user1_headers = authenticated_headers["user_1"]
        
        # Test message creation response time
        start_time = time.time()
        response = test_client.post(
            "/api/messages/",
            json={
                "content": "Performance test message",
                "receiver_id": "test_receiver",
                "message_type": "text"
            },
            headers=user1_headers
        )
        response_time = time.time() - start_time
        
        assert response.status_code == 201
        assert response_time < 0.2  # Should respond within 200ms
        
        # Test message retrieval response time
        start_time = time.time()
        response = test_client.get(
            "/api/messages/",
            headers=user1_headers
        )
        response_time = time.time() - start_time
        
        assert response.status_code == 200
        assert response_time < 0.2  # Should respond within 200ms

    @pytest.mark.performance
    async def test_concurrent_user_handling(self, test_client, authenticated_headers):
        """Test system can handle 100+ concurrent users"""
        # This would be implemented with actual load testing tools
        # For now, we'll simulate with multiple concurrent requests
        
        async def simulate_user_activity():
            user_headers = authenticated_headers["user_1"]
            tasks = []
            
            # Simulate user sending messages
            for i in range(10):
                task = test_client.post(
                    "/api/messages/",
                    json={
                        "content": f"Concurrent user message {i}",
                        "receiver_id": "test_receiver",
                        "message_type": "text"
                    },
                    headers=user_headers
                )
                tasks.append(task)
            
            return await asyncio.gather(*tasks)
        
        # Simulate 10 concurrent users
        user_tasks = [simulate_user_activity() for _ in range(10)]
        results = await asyncio.gather(*user_tasks)
        
        # All requests should succeed
        for user_results in results:
            for response in user_results:
                assert response.status_code == 201

    @pytest.mark.performance
    async def test_database_query_performance(self, test_client, authenticated_headers):
        """Test database query performance"""
        user1_headers = authenticated_headers["user_1"]
        
        # Create test data
        for i in range(1000):
            test_client.post(
                "/api/messages/",
                json={
                    "content": f"Query performance test {i}",
                    "receiver_id": "test_receiver",
                    "message_type": "text"
                },
                headers=user1_headers
            )
        
        # Test search performance
        start_time = time.time()
        response = test_client.get(
            "/api/messages/search?query=performance",
            headers=user1_headers
        )
        search_time = time.time() - start_time
        
        assert response.status_code == 200
        assert search_time < 1.0  # Search should complete within 1 second
        
        # Test pagination performance
        start_time = time.time()
        response = test_client.get(
            "/api/messages/?page=1&size=100",
            headers=user1_headers
        )
        pagination_time = time.time() - start_time
        
        assert response.status_code == 200
        assert pagination_time < 0.5  # Pagination should be fast


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
