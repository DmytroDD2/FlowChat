import { apiClient } from './apiClient';
import type { Message, MessageCreate, MessageUpdate, MessageList } from '../types/message';
import type { ApiResponse, PaginatedResponse } from '../types/api';

export class MessageService {
  private static readonly BASE_URL = '/messages';

  /**
   * Get messages for a specific receiver
   */
  static async getMessages(
    receiverId: number,
    page: number = 1,
    limit: number = 50
  ): Promise<PaginatedResponse<Message>> {
    const response = await apiClient.get<any>(
      this.BASE_URL,
      {
        params: { 
          receiver_id: receiverId,
          page, 
          size: limit 
        }
      }
    );
    
    // Transform backend response to frontend format
    console.log('🔍 MessageService - raw backend messages:', response.data.messages?.slice(0, 3).map((msg: any) => ({
      id: msg.id,
      sender_id: msg.sender_id,
      receiver_id: msg.receiver_id,
      content: msg.content?.substring(0, 20) + '...',
      attachments: msg.attachments?.length || 0
    })));
    
    const transformedMessages = response.data.messages?.map((msg: any) => ({
      id: msg.id,
      chatId: `conv_${receiverId}`, // Create chat ID from receiver
      senderId: msg.sender_id.toString(), // Convert to string
      content: msg.content,
      type: msg.message_type || 'text',
      status: msg.status || 'sent',
      priority: 'normal' as const,
      isEdited: msg.is_edited || false,
      editedAt: msg.edited_at,
      isDeleted: msg.is_deleted || false,
      deletedAt: msg.deleted_at,
      replyToId: undefined,
      createdAt: msg.sent_at || msg.created_at,
      updatedAt: msg.updated_at,
      readBy: [],
      // File attachment fields from backend
      fileUrl: msg.file_url,
      fileName: msg.file_name,
      fileSize: msg.file_size,
      mimeType: msg.mime_type,
      attachments: msg.attachments || undefined,
      metadata: undefined
    })) || [];
    
    // Remove duplicates based on message ID
    const uniqueMessages = transformedMessages.filter((message, index, self) => 
      index === self.findIndex(m => m.id === message.id)
    );
    
    return {
      ...response.data,
      messages: uniqueMessages
    };
  }

  /**
   * Send a new message
   */
  static async sendMessage(messageData: MessageCreate): Promise<ApiResponse<Message>> {
    const response = await apiClient.post<ApiResponse<Message>>(
      this.BASE_URL,
      messageData
    );
    return response.data;
  }

  /**
   * Edit an existing message
   */
  static async editMessage(
    messageId: string,
    messageData: MessageUpdate
  ): Promise<ApiResponse<Message>> {
    const response = await apiClient.put<ApiResponse<Message>>(
      `${this.BASE_URL}/${messageId}`,
      messageData
    );
    return response.data;
  }

  /**
   * Delete a message
   */
  static async deleteMessage(messageId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.delete<ApiResponse<void>>(
      `${this.BASE_URL}/${messageId}`
    );
    return response.data;
  }

  /**
   * Mark messages as read
   */
  static async markAsRead(messageIds: string[]): Promise<ApiResponse<void>> {
    const response = await apiClient.post<ApiResponse<void>>(
      `${this.BASE_URL}/mark-read`,
      { message_ids: messageIds }
    );
    return response.data;
  }

  /**
   * Search messages in a chat
   */
  static async searchMessages(
    chatId: string,
    query: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedResponse<Message>> {
    const response = await apiClient.get<PaginatedResponse<Message>>(
      `${this.BASE_URL}/search`,
      {
        params: { chat_id: chatId, q: query, page, limit }
      }
    );
    return response.data;
  }

  /**
   * Get message by ID
   */
  static async getMessage(messageId: string): Promise<ApiResponse<Message>> {
    const response = await apiClient.get<ApiResponse<Message>>(
      `${this.BASE_URL}/${messageId}`
    );
    return response.data;
  }

  /**
   * Get unread message count for a chat
   */
  static async getUnreadCount(chatId: string): Promise<ApiResponse<{ count: number }>> {
    const response = await apiClient.get<ApiResponse<{ count: number }>>(
      `${this.BASE_URL}/unread-count/${chatId}`
    );
    return response.data;
  }

  /**
   * Get unread message count for all chats
   */
  static async getAllUnreadCounts(): Promise<ApiResponse<Record<string, number>>> {
    const response = await apiClient.get<ApiResponse<Record<string, number>>>(
      `${this.BASE_URL}/unread-counts`
    );
    return response.data;
  }

  /**
   * Upload file attachment
   */
  static async uploadFile(
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; message: string; file?: { file_url: string; file_name: string; file_size: number; mime_type: string }; error?: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<{ success: boolean; message: string; file?: { file_url: string; file_name: string; file_size: number; mime_type: string }; error?: string }>(
      '/files/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onProgress(progress);
          }
        }
      }
    );
    
    console.log('📤 File upload response:', response.data);
    console.log('📤 File upload response file object:', response.data.file);
    
    // Transform backend response to frontend format
    if (response.data.success && response.data.file) {
      const backendFile = response.data.file;
      console.log('📤 Backend file object keys:', Object.keys(backendFile));
      console.log('📤 Backend file object values:', backendFile);
      
      const transformedFile = {
        file_url: backendFile.file_path, // Backend uses file_path, frontend expects file_url
        file_name: backendFile.original_name, // Backend uses original_name, frontend expects file_name
        file_size: backendFile.file_size,
        mime_type: backendFile.mime_type
      };
      
      console.log('📤 Transformed file data:', transformedFile);
      
      return {
        success: response.data.success,
        message: response.data.message,
        file: transformedFile
      };
    }
    
    return response.data;
  }

  /**
   * Update a message
   */
  static async updateMessage(
    messageId: string,
    updateData: MessageUpdate
  ): Promise<ApiResponse<Message>> {
    const response = await apiClient.put<ApiResponse<Message>>(
      `${this.BASE_URL}/${messageId}`,
      updateData
    );
    return response.data;
  }

  /**
   * Get message statistics
   */
  static async getMessageStats(chatId: string): Promise<ApiResponse<{
    total_messages: number;
    messages_today: number;
    messages_this_week: number;
    messages_this_month: number;
  }>> {
    const response = await apiClient.get<ApiResponse<{
      total_messages: number;
      messages_today: number;
      messages_this_week: number;
      messages_this_month: number;
    }>>(`${this.BASE_URL}/stats/${chatId}`);
    return response.data;
  }
}


