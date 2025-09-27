/**
 * WebSocket Stability Tests
 * Tests WebSocket connection stability, reconnection, and error handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

import { useWebSocket } from '../../hooks/useWebSocket';
import { WebSocketService } from '../../services/websocketService';

// Mock WebSocket
const mockWebSocket = {
  send: vi.fn(),
  close: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  readyState: WebSocket.CONNECTING,
  CONNECTING: WebSocket.CONNECTING,
  OPEN: WebSocket.OPEN,
  CLOSING: WebSocket.CLOSING,
  CLOSED: WebSocket.CLOSED,
};

global.WebSocket = vi.fn(() => mockWebSocket) as any;

describe('WebSocket Stability Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWebSocket.readyState = WebSocket.CONNECTING;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Connection Management', () => {
    it('should establish stable connection', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Simulate successful connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
        expect(result.current.isConnecting).toBe(false);
        expect(result.current.error).toBeNull();
      });
    });

    it('should handle connection failures gracefully', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Simulate connection error
      act(() => {
        mockWebSocket.onerror?.(new Event('error'));
      });

      await waitFor(() => {
        expect(result.current.error).toBeTruthy();
        expect(result.current.isConnected).toBe(false);
      });
    });

    it('should maintain connection state correctly', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Initial connecting state
      expect(result.current.isConnecting).toBe(true);
      expect(result.current.isConnected).toBe(false);

      // Simulate successful connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnecting).toBe(false);
        expect(result.current.isConnected).toBe(true);
      });
    });
  });

  describe('Reconnection Logic', () => {
    it('should attempt reconnection on unexpected disconnect', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish initial connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate unexpected disconnect (code 1006)
      act(() => {
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1006 }));
      });

      // Should attempt reconnection
      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalledTimes(2);
      }, { timeout: 5000 });
    });

    it('should not reconnect on clean disconnect', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish initial connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate clean disconnect (code 1000)
      act(() => {
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1000 }));
      });

      // Should not attempt reconnection
      await waitFor(() => {
        expect(result.current.isConnected).toBe(false);
      });

      // Wait a bit to ensure no reconnection
      await new Promise(resolve => setTimeout(resolve, 1000));
      expect(global.WebSocket).toHaveBeenCalledTimes(1);
    });

    it('should limit reconnection attempts', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish initial connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate multiple connection failures
      for (let i = 0; i < 5; i++) {
        act(() => {
          mockWebSocket.onclose?.(new CloseEvent('close', { code: 1006 }));
        });
        
        // Wait for reconnection attempt
        await waitFor(() => {
          expect(global.WebSocket).toHaveBeenCalledTimes(i + 2);
        }, { timeout: 1000 });
      }

      // Should stop reconnecting after max attempts
      act(() => {
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1006 }));
      });

      await new Promise(resolve => setTimeout(resolve, 2000));
      expect(global.WebSocket).toHaveBeenCalledTimes(6); // Initial + 5 retries
    });

    it('should reset reconnection attempts on successful connection', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish initial connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate connection failure and reconnection
      act(() => {
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1006 }));
      });

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalledTimes(2);
      });

      // Simulate successful reconnection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
        expect(result.current.error).toBeNull();
      });

      // Simulate another failure - should start fresh
      act(() => {
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1006 }));
      });

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalledTimes(3);
      });
    });
  });

  describe('Message Handling', () => {
    it('should send messages reliably', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Send message
      act(() => {
        result.current.sendMessage({
          content: 'Test message',
          receiver_id: '2',
          message_type: 'text',
        });
      });

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'message',
          data: {
            content: 'Test message',
            receiver_id: '2',
            message_type: 'text',
          },
        })
      );
    });

    it('should handle message send failures', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Mock send failure
      mockWebSocket.send.mockImplementation(() => {
        throw new Error('Send failed');
      });

      // Attempt to send message
      act(() => {
        result.current.sendMessage({
          content: 'Test message',
          receiver_id: '2',
          message_type: 'text',
        });
      });

      // Should handle error gracefully
      expect(result.current.error).toBeTruthy();
    });

    it('should receive and process messages correctly', async () => {
      const onMessage = vi.fn();
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
          onMessage,
        })
      );

      // Establish connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate incoming message
      const messageData = {
        id: '1',
        content: 'Hello from WebSocket!',
        sender_id: '2',
        receiver_id: '1',
        created_at: new Date().toISOString(),
        message_type: 'text',
        status: 'delivered',
      };

      act(() => {
        mockWebSocket.onmessage?.(new MessageEvent('message', {
          data: JSON.stringify({
            type: 'message',
            data: messageData,
          }),
        }));
      });

      expect(onMessage).toHaveBeenCalledWith(messageData);
    });

    it('should handle malformed messages gracefully', async () => {
      const onMessage = vi.fn();
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
          onMessage,
        })
      );

      // Establish connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate malformed message
      act(() => {
        mockWebSocket.onmessage?.(new MessageEvent('message', {
          data: 'invalid json',
        }));
      });

      // Should not crash and not call onMessage
      expect(onMessage).not.toHaveBeenCalled();
      expect(result.current.error).toBeTruthy();
    });
  });

  describe('Heartbeat Mechanism', () => {
    it('should send heartbeat messages', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Fast-forward time to trigger heartbeat
      vi.useFakeTimers();
      
      act(() => {
        vi.advanceTimersByTime(30000); // 30 seconds
      });

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        JSON.stringify({ type: 'ping' })
      );

      vi.useRealTimers();
    });

    it('should handle heartbeat responses', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate pong response
      act(() => {
        mockWebSocket.onmessage?.(new MessageEvent('message', {
          data: JSON.stringify({ type: 'pong' }),
        }));
      });

      // Should handle pong without errors
      expect(result.current.error).toBeNull();
    });
  });

  describe('Service Integration', () => {
    it('should work with WebSocketService class', async () => {
      const wsService = new WebSocketService('ws://localhost:8000/ws');
      
      const onConnect = vi.fn();
      const onDisconnect = vi.fn();
      const onError = vi.fn();
      const onMessage = vi.fn();

      wsService.setCallbacks({
        onConnect,
        onDisconnect,
        onError,
        onMessage,
      });

      // Connect
      await act(async () => {
        await wsService.connect('test-token');
      });

      // Simulate connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(onConnect).toHaveBeenCalled();
      });

      // Simulate message
      act(() => {
        mockWebSocket.onmessage?.(new MessageEvent('message', {
          data: JSON.stringify({
            type: 'message',
            data: { content: 'Test' },
          }),
        }));
      });

      await waitFor(() => {
        expect(onMessage).toHaveBeenCalledWith({ content: 'Test' });
      });

      // Disconnect
      act(() => {
        wsService.disconnect();
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1000 }));
      });

      await waitFor(() => {
        expect(onDisconnect).toHaveBeenCalled();
      });
    });
  });

  describe('Error Recovery', () => {
    it('should recover from temporary network issues', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'test-token',
        })
      );

      // Establish initial connection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      // Simulate network error
      act(() => {
        mockWebSocket.onerror?.(new Event('error'));
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1006 }));
      });

      // Should attempt reconnection
      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalledTimes(2);
      });

      // Simulate successful reconnection
      act(() => {
        mockWebSocket.readyState = WebSocket.OPEN;
        mockWebSocket.onopen?.(new Event('open'));
      });

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
        expect(result.current.error).toBeNull();
      });
    });

    it('should handle token expiration gracefully', async () => {
      const { result } = renderHook(() =>
        useWebSocket({
          url: 'ws://localhost:8000/ws',
          token: 'expired-token',
        })
      );

      // Simulate authentication failure
      act(() => {
        mockWebSocket.onclose?.(new CloseEvent('close', { code: 1008 }));
      });

      await waitFor(() => {
        expect(result.current.error).toBeTruthy();
        expect(result.current.isConnected).toBe(false);
      });
    });
  });
});
