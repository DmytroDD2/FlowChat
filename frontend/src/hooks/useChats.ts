import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChatService, type ChatCreate, type ChatUpdate } from '../services/chatService';
import { queryKeys } from '../providers/QueryProvider';
import type { Chat } from '../types/chat';
import type { User } from '../types/user';
import type { ApiResponse } from '../types/api';

/**
 * Hook for fetching all chats
 */
export const useChatsQuery = () => {
  return useQuery({
    queryKey: queryKeys.chats.lists(),
    queryFn: async () => {
      const response = await ChatService.getChats();
      return response.data;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};

/**
 * Hook for fetching a specific chat
 */
export const useChatQuery = (chatId: string) => {
  return useQuery({
    queryKey: queryKeys.chats.detail(chatId),
    queryFn: async () => {
      const response = await ChatService.getChat(chatId);
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!chatId,
  });
};

/**
 * Hook for fetching chat participants
 */
export const useChatParticipantsQuery = (chatId: string) => {
  return useQuery({
    queryKey: queryKeys.chats.participants(chatId),
    queryFn: async () => {
      const response = await ChatService.getParticipants(chatId);
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!chatId,
  });
};

/**
 * Hook for fetching chat statistics
 */
export const useChatStatsQuery = (chatId: string) => {
  return useQuery({
    queryKey: queryKeys.chats.stats(chatId),
    queryFn: async () => {
      const response = await ChatService.getChatStats(chatId);
      return response.data;
    },
    staleTime: 10 * 60 * 1000, // 10 minutes - stats don't change often
    enabled: !!chatId,
  });
};

/**
 * Hook for fetching archived chats
 */
export const useArchivedChatsQuery = () => {
  return useQuery({
    queryKey: queryKeys.chats.archived(),
    queryFn: async () => {
      const response = await ChatService.getArchivedChats();
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

/**
 * Hook for creating a new chat
 */
export const useCreateChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.createChat,
    onSuccess: (response) => {
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
      
      // Add the new chat to the cache
      if (response.data) {
        queryClient.setQueryData(
          queryKeys.chats.detail(response.data.id),
          response.data
        );
      }
    },
  });
};

/**
 * Hook for updating a chat
 */
export const useUpdateChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ chatId, data }: { chatId: string; data: ChatUpdate }) =>
      ChatService.updateChat(chatId, data),
    onSuccess: (response, { chatId }) => {
      // Update the chat in cache
      if (response.data) {
        queryClient.setQueryData(
          queryKeys.chats.detail(chatId),
          response.data
        );
      }
      
      // Invalidate chats list to reflect changes
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for deleting a chat
 */
export const useDeleteChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.deleteChat,
    onSuccess: (response, chatId) => {
      // Remove the chat from cache
      queryClient.removeQueries({ queryKey: queryKeys.chats.detail(chatId) });
      
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for adding participants to a chat
 */
export const useAddParticipantsMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ chatId, participantIds }: { chatId: string; participantIds: string[] }) =>
      ChatService.addParticipants(chatId, participantIds),
    onSuccess: (response, { chatId }) => {
      // Update the chat in cache
      if (response.data) {
        queryClient.setQueryData(
          queryKeys.chats.detail(chatId),
          response.data
        );
      }
      
      // Invalidate participants query
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.participants(chatId) });
      
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for removing participants from a chat
 */
export const useRemoveParticipantsMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ chatId, participantIds }: { chatId: string; participantIds: string[] }) =>
      ChatService.removeParticipants(chatId, participantIds),
    onSuccess: (response, { chatId }) => {
      // Update the chat in cache
      if (response.data) {
        queryClient.setQueryData(
          queryKeys.chats.detail(chatId),
          response.data
        );
      }
      
      // Invalidate participants query
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.participants(chatId) });
      
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for leaving a chat
 */
export const useLeaveChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.leaveChat,
    onSuccess: (response, chatId) => {
      // Remove the chat from cache
      queryClient.removeQueries({ queryKey: queryKeys.chats.detail(chatId) });
      
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for getting or creating a direct chat
 */
export const useGetOrCreateDirectChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.getOrCreateDirectChat,
    onSuccess: (response) => {
      // Add the chat to cache
      if (response.data) {
        queryClient.setQueryData(
          queryKeys.chats.detail(response.data.id),
          response.data
        );
      }
      
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for marking a chat as read
 */
export const useMarkChatAsReadMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.markChatAsRead,
    onSuccess: (response, chatId) => {
      // Update the chat in cache to reflect read status
      queryClient.setQueryData(
        queryKeys.chats.detail(chatId),
        (old: Chat | undefined) => {
          if (!old) return old;
          return {
            ...old,
            unread_count: 0,
            updated_at: new Date().toISOString(),
          };
        }
      );
      
      // Invalidate chats list
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
    },
  });
};

/**
 * Hook for archiving a chat
 */
export const useArchiveChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.archiveChat,
    onSuccess: (response, chatId) => {
      // Remove the chat from active chats cache
      queryClient.removeQueries({ queryKey: queryKeys.chats.detail(chatId) });
      
      // Invalidate both active and archived chats lists
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.archived() });
    },
  });
};

/**
 * Hook for unarchiving a chat
 */
export const useUnarchiveChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.unarchiveChat,
    onSuccess: (response, chatId) => {
      // Invalidate both active and archived chats lists
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.archived() });
    },
  });
};

/**
 * Hook for muting a chat
 */
export const useMuteChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ chatId, duration }: { chatId: string; duration?: number }) =>
      ChatService.muteChat(chatId, duration),
    onSuccess: (response, { chatId }) => {
      // Invalidate chats list to reflect mute status
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.detail(chatId) });
    },
  });
};

/**
 * Hook for unmuting a chat
 */
export const useUnmuteChatMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ChatService.unmuteChat,
    onSuccess: (response, chatId) => {
      // Invalidate chats list to reflect unmute status
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.detail(chatId) });
    },
  });
};

/**
 * Hook for searching users to add to chat
 */
export const useChatUserSearchQuery = (query: string, limit: number = 20) => {
  return useQuery({
    queryKey: [...queryKeys.chats.all, 'search', { query, limit }],
    queryFn: async () => {
      const response = await ChatService.searchUsers(query, limit);
      return response.data;
    },
    enabled: query.length > 0,
    staleTime: 30 * 1000, // 30 seconds for search results
  });
};
