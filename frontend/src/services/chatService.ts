import { apiClient } from './apiClient';
import type { User } from '../types/user';
import type { ApiResponse, PaginatedResponse } from '../types/api';

export interface Chat {
  id: string;
  name: string;
  type: 'direct' | 'group';
  participants: User[];
  last_message?: {
    id: string;
    content: string;
    sender_id: string;
    sender_username: string;
    created_at: string;
    type: 'text' | 'image' | 'file';
  };
  unread_count: number;
  is_online: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatCreate {
  name?: string;
  type: 'direct' | 'group';
  participant_ids: string[];
}

export interface ChatUpdate {
  name?: string;
  description?: string;
}

export class ChatService {
  private static readonly BASE_URL = '/messages/conversations';

  /**
   * Get all chats for the current user (using conversations endpoint)
   */
  static async getChats(): Promise<ApiResponse<Chat[]>> {
    try {
      console.log('🔍 ChatService.getChats: Fetching conversations from', this.BASE_URL);
      console.log('🔍 ChatService.getChats: Full URL will be:', `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'}${this.BASE_URL}`);
      
      // Check authentication
      const token = localStorage.getItem('accessToken');
      console.log('🔍 ChatService.getChats: Auth token exists:', !!token);
      if (token) {
        console.log('🔍 ChatService.getChats: Token preview:', token.substring(0, 20) + '...');
      }
      
      // The backend returns MessageList, not Chat[], so we need to transform it
      const response = await apiClient.get(this.BASE_URL);
      console.log('🔍 ChatService.getChats: Raw response:', response.data);
      
      // Transform MessageList to Chat[] format
      const messageList = response.data;
      const chats: Chat[] = [];
      
      // Group messages by conversation partner to create chat objects
      const conversationMap = new Map<string, Chat>();
      
      if (messageList.messages && Array.isArray(messageList.messages)) {
        console.log('🔍 ChatService.getChats: Processing', messageList.messages.length, 'messages');
        
        messageList.messages.forEach((message: any) => {
          // Determine the conversation partner (the other user in the conversation)
          const userData = localStorage.getItem('user');
          const currentUserId = userData ? JSON.parse(userData).id : 1; // Get user ID from stored user data
          const partnerId = message.sender_id === currentUserId ? message.receiver_id : message.sender_id;
          const chatId = `conv_${partnerId}`;
          
          if (!conversationMap.has(chatId)) {
            console.log('🔍 ChatService.getChats: Creating new chat for partner:', partnerId);
            conversationMap.set(chatId, {
              id: chatId,
              name: `User ${partnerId}`, // TODO: Get actual username
              type: 'direct' as const,
              participants: [], // TODO: Get actual user data
              last_message: {
                id: message.id,
                content: message.content,
                sender_id: message.sender_id.toString(),
                sender_username: '', // TODO: Get actual username
                created_at: message.sent_at || message.created_at,
                type: message.message_type || 'text'
              },
              unread_count: 0, // TODO: Calculate actual unread count
              is_online: false, // TODO: Get actual online status
              created_at: message.created_at,
              updated_at: message.updated_at
            });
          } else {
            // Update the last message if this message is more recent
            const existingChat = conversationMap.get(chatId)!;
            const messageTime = new Date(message.sent_at || message.created_at);
            const lastMessageTime = new Date(existingChat.last_message?.created_at || 0);
            
            if (messageTime > lastMessageTime) {
              existingChat.last_message = {
                id: message.id,
                content: message.content,
                sender_id: message.sender_id.toString(),
                sender_username: '', // TODO: Get actual username
                created_at: message.sent_at || message.created_at,
                type: message.message_type || 'text'
              };
              existingChat.updated_at = message.updated_at;
            }
          }
        });
      } else {
        console.log('🔍 ChatService.getChats: No messages found or invalid format');
      }
      
      const chatArray = Array.from(conversationMap.values());
      console.log('🔍 ChatService.getChats: Created', chatArray.length, 'chats');
      
      // Transform to match ChatLayout interface
      const transformedChats = chatArray.map(chat => ({
        id: chat.id,
        name: chat.name,
        lastMessage: chat.last_message ? {
          content: chat.last_message.content,
          timestamp: chat.last_message.created_at,
          sender: chat.last_message.sender_username || `User ${chat.last_message.sender_id}`
        } : undefined,
        unreadCount: chat.unread_count,
        isOnline: chat.is_online,
        avatar: undefined // TODO: Get actual avatar
      }));
      
      console.log('🔍 ChatService.getChats: Transformed chats:', transformedChats);
      
      return {
        success: true,
        data: transformedChats,
        status: 200
      };
    } catch (error) {
      console.error('❌ ChatService.getChats: Error fetching chats:', error);
      
      // Check if it's an authentication error
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as any;
        if (axiosError.response?.status === 401) {
          console.error('❌ Authentication error - user not logged in');
      return {
        success: false,
        data: [],
        status: 401
      };
        }
      }
      
      return {
        success: false,
        data: [],
        status: 500
      };
    }
  }

  /**
   * Get a specific chat by ID
   */
  static async getChat(chatId: string): Promise<ApiResponse<Chat>> {
    const response = await apiClient.get<ApiResponse<Chat>>(`${this.BASE_URL}/${chatId}`);
    return response.data;
  }

  /**
   * Create a new chat
   */
  static async createChat(chatData: ChatCreate): Promise<ApiResponse<Chat>> {
    const response = await apiClient.post<ApiResponse<Chat>>(this.BASE_URL, chatData);
    return response.data;
  }

  /**
   * Update a chat
   */
  static async updateChat(chatId: string, chatData: ChatUpdate): Promise<ApiResponse<Chat>> {
    const response = await apiClient.put<ApiResponse<Chat>>(`${this.BASE_URL}/${chatId}`, chatData);
    return response.data;
  }

  /**
   * Delete a chat
   */
  static async deleteChat(chatId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.delete<ApiResponse<void>>(`${this.BASE_URL}/${chatId}`);
    return response.data;
  }

  /**
   * Add participants to a chat
   */
  static async addParticipants(chatId: string, participantIds: string[]): Promise<ApiResponse<Chat>> {
    const response = await apiClient.post<ApiResponse<Chat>>(
      `${this.BASE_URL}/${chatId}/participants`,
      { participant_ids: participantIds }
    );
    return response.data;
  }

  /**
   * Remove participants from a chat
   */
  static async removeParticipants(chatId: string, participantIds: string[]): Promise<ApiResponse<Chat>> {
    const response = await apiClient.delete<ApiResponse<Chat>>(
      `${this.BASE_URL}/${chatId}/participants`,
      { data: { participant_ids: participantIds } }
    );
    return response.data;
  }

  /**
   * Leave a chat
   */
  static async leaveChat(chatId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(`${this.BASE_URL}/${chatId}/leave`);
    return response.data;
  }

  /**
   * Get chat participants
   */
  static async getParticipants(chatId: string): Promise<ApiResponse<User[]>> {
    const response = await apiClient.get<ApiResponse<User[]>>(`${this.BASE_URL}/${chatId}/participants`);
    return response.data;
  }

  /**
   * Search for users to add to chat
   */
  static async searchUsers(query: string, limit: number = 20): Promise<ApiResponse<User[]>> {
    const response = await apiClient.get<ApiResponse<User[]>>('/api/users/search', {
      params: { q: query, limit }
    });
    return response.data;
  }

  /**
   * Get or create direct chat with a user
   */
  static async getOrCreateDirectChat(userId: string): Promise<ApiResponse<Chat>> {
    const response = await apiClient.post<ApiResponse<Chat>>(
      `${this.BASE_URL}/direct`,
      { user_id: userId }
    );
    return response.data;
  }

  /**
   * Mark chat as read
   */
  static async markChatAsRead(chatId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(`${this.BASE_URL}/${chatId}/read`);
    return response.data;
  }

  /**
   * Get chat statistics
   */
  static async getChatStats(chatId: string): Promise<ApiResponse<{
    total_messages: number;
    total_participants: number;
    created_at: string;
    last_activity: string;
  }>> {
    const response = await apiClient.get<ApiResponse<{
      total_messages: number;
      total_participants: number;
      created_at: string;
      last_activity: string;
    }>>(`${this.BASE_URL}/${chatId}/stats`);
    return response.data;
  }

  /**
   * Archive a chat
   */
  static async archiveChat(chatId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(`${this.BASE_URL}/${chatId}/archive`);
    return response.data;
  }

  /**
   * Unarchive a chat
   */
  static async unarchiveChat(chatId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(`${this.BASE_URL}/${chatId}/unarchive`);
    return response.data;
  }

  /**
   * Get archived chats
   */
  static async getArchivedChats(): Promise<ApiResponse<Chat[]>> {
    const response = await apiClient.get<ApiResponse<Chat[]>>(`${this.BASE_URL}/archived`);
    return response.data;
  }

  /**
   * Mute a chat
   */
  static async muteChat(chatId: string, duration?: number): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(`${this.BASE_URL}/${chatId}/mute`, {
      duration
    });
    return response.data;
  }

  /**
   * Unmute a chat
   */
  static async unmuteChat(chatId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(`${this.BASE_URL}/${chatId}/unmute`);
    return response.data;
  }
}


