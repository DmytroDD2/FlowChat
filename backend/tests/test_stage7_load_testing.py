"""
Stage 7: Load Testing
Tests system performance under high load conditions
"""

import asyncio
import time
import statistics
from typing import List, Dict, Any
import pytest
from httpx import AsyncClient
from fastapi.testclient import TestClient

from app.main import app


class LoadTester:
    """Load testing utilities"""
    
    def __init__(self, base_url: str = "http://test"):
        self.base_url = base_url
        self.results: List[Dict[str, Any]] = []
    
    async def measure_request_time(self, client: AsyncClient, method: str, url: str, **kwargs) -> float:
        """Measure the time taken for a single request"""
        start_time = time.time()
        response = await client.request(method, url, **kwargs)
        end_time = time.time()
        
        self.results.append({
            "method": method,
            "url": url,
            "status_code": response.status_code,
            "response_time": end_time - start_time,
            "timestamp": start_time
        })
        
        return end_time - start_time
    
    def get_statistics(self) -> Dict[str, float]:
        """Get performance statistics from collected results"""
        if not self.results:
            return {}
        
        response_times = [r["response_time"] for r in self.results]
        status_codes = [r["status_code"] for r in self.results]
        
        return {
            "total_requests": len(self.results),
            "avg_response_time": statistics.mean(response_times),
            "median_response_time": statistics.median(response_times),
            "p95_response_time": statistics.quantiles(response_times, n=20)[18] if len(response_times) > 20 else max(response_times),
            "p99_response_time": statistics.quantiles(response_times, n=100)[98] if len(response_times) > 100 else max(response_times),
            "max_response_time": max(response_times),
            "min_response_time": min(response_times),
            "success_rate": sum(1 for code in status_codes if 200 <= code < 300) / len(status_codes) * 100,
            "error_rate": sum(1 for code in status_codes if code >= 400) / len(status_codes) * 100
        }


class TestLoadTesting:
    """Load testing test cases"""
    
    @pytest.fixture
    async def load_tester(self):
        """Create load tester instance"""
        return LoadTester()
    
    @pytest.fixture
    async def test_users(self, test_client):
        """Create multiple test users for load testing"""
        users = []
        
        for i in range(10):
            response = test_client.post("/api/auth/register", json={
                "username": f"load_test_user_{i}",
                "email": f"loadtest{i}@example.com",
                "password": "testpassword123"
            })
            if response.status_code == 201:
                users.append(response.json())
        
        return users
    
    @pytest.fixture
    async def user_tokens(self, test_client, test_users):
        """Get authentication tokens for test users"""
        tokens = []
        
        for user in test_users:
            response = test_client.post("/api/auth/login", data={
                "username": user["user"]["email"],
                "password": "testpassword123"
            })
            if response.status_code == 200:
                token_data = response.json()
                tokens.append({
                    "token": token_data["access_token"],
                    "user_id": user["user"]["id"]
                })
        
        return tokens

    @pytest.mark.load_test
    async def test_concurrent_message_creation(self, load_tester, user_tokens):
        """Test concurrent message creation performance"""
        async with AsyncClient(app=app, base_url="http://test") as client:
            # Prepare concurrent requests
            tasks = []
            
            for i in range(100):  # 100 concurrent message creations
                token = user_tokens[i % len(user_tokens)]["token"]
                headers = {"Authorization": f"Bearer {token}"}
                
                message_data = {
                    "content": f"Load test message {i}",
                    "receiver_id": user_tokens[(i + 1) % len(user_tokens)]["user_id"],
                    "message_type": "text"
                }
                
                task = load_tester.measure_request_time(
                    client, "POST", "/api/messages/",
                    json=message_data, headers=headers
                )
                tasks.append(task)
            
            # Execute all requests concurrently
            start_time = time.time()
            await asyncio.gather(*tasks)
            total_time = time.time() - start_time
            
            # Analyze results
            stats = load_tester.get_statistics()
            
            print(f"\nConcurrent Message Creation Results:")
            print(f"Total time: {total_time:.2f}s")
            print(f"Requests per second: {stats['total_requests'] / total_time:.2f}")
            print(f"Average response time: {stats['avg_response_time']:.3f}s")
            print(f"P95 response time: {stats['p95_response_time']:.3f}s")
            print(f"Success rate: {stats['success_rate']:.1f}%")
            
            # Assertions
            assert stats['success_rate'] >= 95, f"Success rate too low: {stats['success_rate']:.1f}%"
            assert stats['avg_response_time'] < 0.5, f"Average response time too high: {stats['avg_response_time']:.3f}s"
            assert stats['p95_response_time'] < 1.0, f"P95 response time too high: {stats['p95_response_time']:.3f}s"
            assert total_time < 30, f"Total execution time too high: {total_time:.2f}s"

    @pytest.mark.load_test
    async def test_concurrent_message_retrieval(self, load_tester, user_tokens):
        """Test concurrent message retrieval performance"""
        async with AsyncClient(app=app, base_url="http://test") as client:
            # Prepare concurrent requests
            tasks = []
            
            for i in range(200):  # 200 concurrent message retrievals
                token = user_tokens[i % len(user_tokens)]["token"]
                headers = {"Authorization": f"Bearer {token}"}
                
                task = load_tester.measure_request_time(
                    client, "GET", "/api/messages/", headers=headers
                )
                tasks.append(task)
            
            # Execute all requests concurrently
            start_time = time.time()
            await asyncio.gather(*tasks)
            total_time = time.time() - start_time
            
            # Analyze results
            stats = load_tester.get_statistics()
            
            print(f"\nConcurrent Message Retrieval Results:")
            print(f"Total time: {total_time:.2f}s")
            print(f"Requests per second: {stats['total_requests'] / total_time:.2f}")
            print(f"Average response time: {stats['avg_response_time']:.3f}s")
            print(f"P95 response time: {stats['p95_response_time']:.3f}s")
            print(f"Success rate: {stats['success_rate']:.1f}%")
            
            # Assertions
            assert stats['success_rate'] >= 98, f"Success rate too low: {stats['success_rate']:.1f}%"
            assert stats['avg_response_time'] < 0.3, f"Average response time too high: {stats['avg_response_time']:.3f}s"
            assert stats['p95_response_time'] < 0.8, f"P95 response time too high: {stats['p95_response_time']:.3f}s"

    @pytest.mark.load_test
    async def test_sustained_load(self, load_tester, user_tokens):
        """Test sustained load over time"""
        async with AsyncClient(app=app, base_url="http://test") as client:
            duration = 60  # 60 seconds of sustained load
            requests_per_second = 10
            total_requests = duration * requests_per_second
            
            print(f"\nStarting sustained load test: {requests_per_second} RPS for {duration} seconds")
            
            start_time = time.time()
            tasks = []
            
            for i in range(total_requests):
                # Stagger requests to maintain RPS
                await asyncio.sleep(1.0 / requests_per_second)
                
                token = user_tokens[i % len(user_tokens)]["token"]
                headers = {"Authorization": f"Bearer {token}"}
                
                task = load_tester.measure_request_time(
                    client, "GET", "/api/messages/", headers=headers
                )
                tasks.append(task)
                
                # Check if we've exceeded duration
                if time.time() - start_time >= duration:
                    break
            
            # Wait for remaining requests to complete
            await asyncio.gather(*tasks, return_exceptions=True)
            
            # Analyze results
            stats = load_tester.get_statistics()
            actual_duration = time.time() - start_time
            actual_rps = stats['total_requests'] / actual_duration
            
            print(f"\nSustained Load Test Results:")
            print(f"Duration: {actual_duration:.2f}s")
            print(f"Total requests: {stats['total_requests']}")
            print(f"Actual RPS: {actual_rps:.2f}")
            print(f"Average response time: {stats['avg_response_time']:.3f}s")
            print(f"P95 response time: {stats['p95_response_time']:.3f}s")
            print(f"Success rate: {stats['success_rate']:.1f}%")
            
            # Assertions
            assert stats['success_rate'] >= 95, f"Success rate too low: {stats['success_rate']:.1f}%"
            assert actual_rps >= requests_per_second * 0.8, f"RPS too low: {actual_rps:.2f}"
            assert stats['avg_response_time'] < 0.5, f"Average response time too high: {stats['avg_response_time']:.3f}s"

    @pytest.mark.load_test
    async def test_memory_usage_under_load(self, load_tester, user_tokens):
        """Test memory usage under load"""
        import psutil
        import os
        
        # Get initial memory usage
        process = psutil.Process(os.getpid())
        initial_memory = process.memory_info().rss / 1024 / 1024  # MB
        
        async with AsyncClient(app=app, base_url="http://test") as client:
            # Create load
            tasks = []
            
            for i in range(500):  # 500 requests to create load
                token = user_tokens[i % len(user_tokens)]["token"]
                headers = {"Authorization": f"Bearer {token}"}
                
                task = load_tester.measure_request_time(
                    client, "GET", "/api/messages/", headers=headers
                )
                tasks.append(task)
            
            await asyncio.gather(*tasks)
            
            # Check memory usage
            final_memory = process.memory_info().rss / 1024 / 1024  # MB
            memory_increase = final_memory - initial_memory
            
            print(f"\nMemory Usage Test Results:")
            print(f"Initial memory: {initial_memory:.2f} MB")
            print(f"Final memory: {final_memory:.2f} MB")
            print(f"Memory increase: {memory_increase:.2f} MB")
            
            # Assertions
            assert memory_increase < 100, f"Memory increase too high: {memory_increase:.2f} MB"

    @pytest.mark.load_test
    async def test_database_connection_pool(self, load_tester, user_tokens):
        """Test database connection pool under load"""
        async with AsyncClient(app=app, base_url="http://test") as client:
            # Create many concurrent database operations
            tasks = []
            
            for i in range(1000):  # 1000 concurrent database operations
                token = user_tokens[i % len(user_tokens)]["token"]
                headers = {"Authorization": f"Bearer {token}"}
                
                # Mix of different operations
                if i % 3 == 0:
                    # Message creation
                    message_data = {
                        "content": f"DB load test message {i}",
                        "receiver_id": user_tokens[(i + 1) % len(user_tokens)]["user_id"],
                        "message_type": "text"
                    }
                    task = load_tester.measure_request_time(
                        client, "POST", "/api/messages/",
                        json=message_data, headers=headers
                    )
                elif i % 3 == 1:
                    # Message retrieval
                    task = load_tester.measure_request_time(
                        client, "GET", "/api/messages/", headers=headers
                    )
                else:
                    # User search
                    task = load_tester.measure_request_time(
                        client, "GET", "/api/users/search?query=load", headers=headers
                    )
                
                tasks.append(task)
            
            # Execute all requests
            start_time = time.time()
            await asyncio.gather(*tasks)
            total_time = time.time() - start_time
            
            # Analyze results
            stats = load_tester.get_statistics()
            
            print(f"\nDatabase Connection Pool Test Results:")
            print(f"Total operations: {stats['total_requests']}")
            print(f"Total time: {total_time:.2f}s")
            print(f"Operations per second: {stats['total_requests'] / total_time:.2f}")
            print(f"Average response time: {stats['avg_response_time']:.3f}s")
            print(f"Success rate: {stats['success_rate']:.1f}%")
            
            # Assertions
            assert stats['success_rate'] >= 95, f"Success rate too low: {stats['success_rate']:.1f}%"
            assert stats['avg_response_time'] < 0.5, f"Average response time too high: {stats['avg_response_time']:.3f}s"

    @pytest.mark.load_test
    async def test_websocket_connection_load(self, user_tokens):
        """Test WebSocket connections under load"""
        import websockets
        import json
        
        # Create multiple WebSocket connections
        connections = []
        messages_received = []
        
        async def websocket_client(token: str, user_id: str):
            uri = f"ws://localhost:8000/ws/connect?token={user_id}"
            try:
                async with websockets.connect(uri) as websocket:
                    connections.append(websocket)
                    
                    # Send test message
                    message = {
                        "type": "message",
                        "data": {
                            "content": f"WebSocket load test from {user_id}",
                            "receiver_id": "test_receiver",
                            "message_type": "text"
                        }
                    }
                    await websocket.send(json.dumps(message))
                    
                    # Wait for response
                    response = await websocket.recv()
                    messages_received.append(response)
                    
            except Exception as e:
                print(f"WebSocket connection error: {e}")
        
        # Create 50 concurrent WebSocket connections
        start_time = time.time()
        tasks = [websocket_client(token["token"], token["user_id"]) for token in user_tokens[:50]]
        await asyncio.gather(*tasks, return_exceptions=True)
        total_time = time.time() - start_time
        
        print(f"\nWebSocket Load Test Results:")
        print(f"Connections attempted: {len(user_tokens[:50])}")
        print(f"Successful connections: {len(connections)}")
        print(f"Messages received: {len(messages_received)}")
        print(f"Total time: {total_time:.2f}s")
        
        # Assertions
        assert len(connections) >= 40, f"Too few successful connections: {len(connections)}"
        assert len(messages_received) >= 40, f"Too few messages received: {len(messages_received)}"

    @pytest.mark.load_test
    async def test_error_handling_under_load(self, load_tester, user_tokens):
        """Test error handling under load conditions"""
        async with AsyncClient(app=app, base_url="http://test") as client:
            # Mix valid and invalid requests
            tasks = []
            
            for i in range(200):
                token = user_tokens[i % len(user_tokens)]["token"]
                headers = {"Authorization": f"Bearer {token}"}
                
                if i % 4 == 0:
                    # Invalid request (empty content)
                    message_data = {
                        "content": "",
                        "receiver_id": "invalid_id",
                        "message_type": "invalid"
                    }
                    task = load_tester.measure_request_time(
                        client, "POST", "/api/messages/",
                        json=message_data, headers=headers
                    )
                elif i % 4 == 1:
                    # Unauthorized request
                    task = load_tester.measure_request_time(
                        client, "GET", "/api/messages/",
                        headers={"Authorization": "Bearer invalid_token"}
                    )
                else:
                    # Valid request
                    message_data = {
                        "content": f"Load test message {i}",
                        "receiver_id": user_tokens[(i + 1) % len(user_tokens)]["user_id"],
                        "message_type": "text"
                    }
                    task = load_tester.measure_request_time(
                        client, "POST", "/api/messages/",
                        json=message_data, headers=headers
                    )
                
                tasks.append(task)
            
            # Execute all requests
            await asyncio.gather(*tasks)
            
            # Analyze results
            stats = load_tester.get_statistics()
            
            print(f"\nError Handling Under Load Results:")
            print(f"Total requests: {stats['total_requests']}")
            print(f"Success rate: {stats['success_rate']:.1f}%")
            print(f"Error rate: {stats['error_rate']:.1f}%")
            print(f"Average response time: {stats['avg_response_time']:.3f}s")
            
            # Assertions
            assert stats['error_rate'] < 50, f"Error rate too high: {stats['error_rate']:.1f}%"
            assert stats['avg_response_time'] < 1.0, f"Average response time too high: {stats['avg_response_time']:.3f}s"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short", "-m", "load_test"])
