import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useMessages } from '../../hooks/useMessages';
import { Message } from '../../types/message';

const mockMessage: Message = {
  id: '1',
  content: 'Hello, world!',
  sender_id: '1',
  chat_id: '1',
  type: 'text',
  status: 'read',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

const mockMessage2: Message = {
  id: '2',
  content: 'How are you?',
  sender_id: '2',
  chat_id: '1',
  type: 'text',
  status: 'read',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

describe('useMessages', () => {
  it('initializes with empty messages array', () => {
    const { result } = renderHook(() => useMessages({}));

    expect(result.current.messages).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.error).toBe(null);
  });

  it('initializes with provided messages', () => {
    const { result } = renderHook(() => useMessages({
      initialMessages: [mockMessage]
    }));

    expect(result.current.messages).toEqual([mockMessage]);
  });

  it('adds a new message', () => {
    const { result } = renderHook(() => useMessages({}));

    act(() => {
      result.current.addMessage(mockMessage);
    });

    expect(result.current.messages).toEqual([mockMessage]);
  });

  it('updates an existing message', () => {
    const { result } = renderHook(() => useMessages({
      initialMessages: [mockMessage]
    }));

    act(() => {
      result.current.updateMessage('1', { content: 'Updated content' });
    });

    expect(result.current.messages[0].content).toBe('Updated content');
  });

  it('deletes a message', () => {
    const { result } = renderHook(() => useMessages({
      initialMessages: [mockMessage, mockMessage2]
    }));

    act(() => {
      result.current.deleteMessage('1');
    });

    expect(result.current.messages).toEqual([mockMessage2]);
  });

  it('clears all messages', () => {
    const { result } = renderHook(() => useMessages({
      initialMessages: [mockMessage, mockMessage2]
    }));

    act(() => {
      result.current.clearMessages();
    });

    expect(result.current.messages).toEqual([]);
  });

  it('sets error', () => {
    const { result } = renderHook(() => useMessages({}));

    act(() => {
      result.current.setError('Test error');
    });

    expect(result.current.error).toBe('Test error');
  });

  it('loads more messages', async () => {
    const mockLoadMore = vi.fn().mockResolvedValue([mockMessage2]);
    const { result } = renderHook(() => useMessages({
      onLoadMore: mockLoadMore
    }));

    await act(async () => {
      await result.current.loadMore();
    });

    expect(mockLoadMore).toHaveBeenCalled();
    expect(result.current.messages).toEqual([mockMessage2]);
  });

  it('handles load more error', async () => {
    const mockLoadMore = vi.fn().mockRejectedValue(new Error('Load failed'));
    const { result } = renderHook(() => useMessages({
      onLoadMore: mockLoadMore
    }));

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.error).toBe('Load failed');
    expect(result.current.isLoading).toBe(false);
  });

  it('sets hasMore to false when no more messages', async () => {
    const mockLoadMore = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() => useMessages({
      onLoadMore: mockLoadMore
    }));

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.hasMore).toBe(false);
  });

  it('resets messages when chatId changes', () => {
    const { result, rerender } = renderHook(
      ({ chatId }) => useMessages({
        chatId,
        initialMessages: [mockMessage]
      }),
      { initialProps: { chatId: '1' } }
    );

    expect(result.current.messages).toEqual([mockMessage]);

    rerender({ chatId: '2' });

    expect(result.current.messages).toEqual([]);
  });

  it('does not load more when already loading', async () => {
    const mockLoadMore = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
    const { result } = renderHook(() => useMessages({
      onLoadMore: mockLoadMore
    }));

    // Start loading
    act(() => {
      result.current.loadMore();
    });

    expect(result.current.isLoading).toBe(true);

    // Try to load more while loading
    await act(async () => {
      await result.current.loadMore();
    });

    // Should only be called once
    expect(mockLoadMore).toHaveBeenCalledTimes(1);
  });

  it('does not load more when hasMore is false', async () => {
    const mockLoadMore = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() => useMessages({
      onLoadMore: mockLoadMore
    }));

    // First load sets hasMore to false
    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.hasMore).toBe(false);

    // Try to load more
    await act(async () => {
      await result.current.loadMore();
    });

    // Should not be called again
    expect(mockLoadMore).toHaveBeenCalledTimes(1);
  });
});


