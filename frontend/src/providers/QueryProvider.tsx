import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Create a query client with optimized defaults for a messaging app
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Cache data for 5 minutes before considering it stale
      staleTime: 5 * 60 * 1000,
      // Keep data in cache for 10 minutes after component unmounts
      cacheTime: 10 * 60 * 1000,
      // Retry failed requests 3 times with exponential backoff
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      // Don't refetch on window focus for better UX in messaging app
      refetchOnWindowFocus: false,
      // Don't refetch on reconnect automatically (we handle this with WebSocket)
      refetchOnReconnect: false,
    },
    mutations: {
      // Retry mutations once for better reliability
      retry: 1,
      retryDelay: 1000,
    },
  },
});

interface QueryProviderProps {
  children: React.ReactNode;
}

export const QueryProvider: React.FC<QueryProviderProps> = ({ children }) => {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

// Export the query client for direct access when needed
export { queryClient };

// Query keys factory for consistent key management
export const queryKeys = {
  // User-related queries
  users: {
    all: ['users'] as const,
    lists: () => [...queryKeys.users.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.users.lists(), { filters }] as const,
    details: () => [...queryKeys.users.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.users.details(), id] as const,
    search: (query: string, limit?: number) => [...queryKeys.users.all, 'search', { query, limit }] as const,
    online: () => [...queryKeys.users.all, 'online'] as const,
    suggestions: () => [...queryKeys.users.all, 'suggestions'] as const,
    contacts: (params?: { limit?: number; offset?: number }) => 
      [...queryKeys.users.all, 'contacts', params] as const,
    blocked: () => [...queryKeys.users.all, 'blocked'] as const,
    activity: (id: string) => [...queryKeys.users.all, 'activity', id] as const,
    stats: (id: string) => [...queryKeys.users.all, 'stats', id] as const,
  },
  
  // Profile-related queries
  profile: {
    all: ['profile'] as const,
    current: () => [...queryKeys.profile.all, 'current'] as const,
    preferences: () => [...queryKeys.profile.all, 'preferences'] as const,
  },
  
  // Message-related queries
  messages: {
    all: ['messages'] as const,
    lists: () => [...queryKeys.messages.all, 'list'] as const,
    list: (chatId: string, page?: number) => 
      [...queryKeys.messages.lists(), chatId, page] as const,
    infinite: (chatId: string) => [...queryKeys.messages.all, 'infinite', chatId] as const,
  },
  
  // Chat-related queries
  chats: {
    all: ['chats'] as const,
    lists: () => [...queryKeys.chats.all, 'list'] as const,
    list: (filters?: Record<string, unknown>) => 
      [...queryKeys.chats.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.chats.all, 'detail', id] as const,
    participants: (id: string) => [...queryKeys.chats.all, 'participants', id] as const,
    stats: (id: string) => [...queryKeys.chats.all, 'stats', id] as const,
    archived: () => [...queryKeys.chats.all, 'archived'] as const,
  },
  
  // File-related queries
  files: {
    all: ['files'] as const,
    upload: () => [...queryKeys.files.all, 'upload'] as const,
    download: (id: string) => [...queryKeys.files.all, 'download', id] as const,
  },
} as const;

