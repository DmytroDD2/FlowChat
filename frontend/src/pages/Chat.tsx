import React, { useState, useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChatLayout } from '../components/layout/ChatLayout';
import { UserSearchModal } from '../components/chat/UserSearchModal';
import { useAuth } from '../hooks/useAuth';
import { useChatContext } from '../store/chatContext';
import { useMessages, useSendMessageMutation } from '../hooks/useMessages';
import { useWebSocketQuery } from '../hooks/useWebSocket';
import { useChatsQuery } from '../hooks/useChats';
import { queryKeys } from '../providers/QueryProvider';
import { MessageService } from '../services/messageService';
import type { MessageCreate } from '../types/message';
import type { UserSearchResult } from '../services/userService';

/**
 * Chat page component using only React Query hooks
 */
export const Chat: React.FC = () => {
  const { authState, logout } = useAuth();
  const { user, isAuthenticated } = authState;
  
  // Use ChatProvider context instead of local state
  const { selectedChatId, selectedReceiverId, setSelectedChat, clearSelectedChat } = useChatContext();
  
  // React Query client for cache management
  const queryClient = useQueryClient();
  
  const [messageSendingError, setMessageSendingError] = useState<string | null>(null);
  const [isUserSearchModalOpen, setIsUserSearchModalOpen] = useState(false);

  // React Query hooks for data management
  const { data: backendChats = [], isLoading: chatsLoading, error: chatsError } = useChatsQuery();

  // Create virtual chat for direct conversations
  const chats = React.useMemo(() => {
    const allChats = [...backendChats];
    
    // If we have a selected chat that starts with 'conv_' and it's not in the backend chats,
    // create a virtual chat object for it
    if (selectedChatId && selectedChatId.startsWith('conv_') && selectedReceiverId) {
      const virtualChatExists = allChats.some(chat => chat.id === selectedChatId);
      
      if (!virtualChatExists) {
        // Create a basic virtual chat
        const virtualChat = {
          id: selectedChatId,
          name: `User ${selectedReceiverId}`,
          type: 'direct' as const,
          participants: [],
          last_message: undefined,
          unread_count: 0,
          is_online: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        allChats.unshift(virtualChat); // Add to beginning of array
      }
    }
    
    // Transform to ChatLayout interface
    return allChats.map(chat => ({
      id: chat.id,
      name: chat.name,
      lastMessage: chat.last_message ? {
        content: chat.last_message.content,
        timestamp: chat.last_message.created_at,
        sender: chat.last_message.sender_username
      } : undefined,
      unreadCount: chat.unread_count || 0,
      isOnline: chat.is_online || false,
      avatar: chat.participants?.[0]?.avatar_url
    }));
  }, [backendChats, selectedChatId, selectedReceiverId]);
  
  // Messages hook with React Query
  const {
    messages,
    isLoading: messagesLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage
  } = useMessages(selectedReceiverId || 0, 50);


  // Send message mutation
  const sendMessageMutation = useSendMessageMutation(selectedReceiverId || 0);

  // WebSocket connection with React Query integration
  const {
    isConnected,
    error: wsError,
    sendMessage: sendWsMessage
  } = useWebSocketQuery({
    url: `${import.meta.env.VITE_WS_URL || 'ws://localhost:8000'}/api/ws/connect`,
    token: user?.id?.toString(), // Backend expects user ID as string
    enabled: isAuthenticated && !!user?.id,
    currentUserId: user?.id?.toString(), // Pass current user ID for chat ID logic
    onConnect: () => {
      console.log('🔌 WebSocket connected successfully');
    },
    onDisconnect: () => {
      console.log('🔌 WebSocket disconnected');
    }
  });

  // Handle chat selection
  const handleChatSelect = useCallback((chatId: string) => {
    // Extract receiver ID from chatId (format: conv_123)
    const receiverId = parseInt(chatId.replace('conv_', ''));
    setSelectedChat(chatId, receiverId);
    // Clear any previous errors
    setMessageSendingError(null);
  }, [setSelectedChat]);

  // Handle sending a message using WebSocket + refetch approach
  const handleSendMessage = useCallback(async (content: string, type: 'text' | 'image' | 'file' | 'video' | 'audio' = 'text', attachments?: any[]) => {
    if (!selectedReceiverId || !user) {
      console.warn('⚠️ Cannot send message: missing receiverId or user');
      return;
    }

    // Generate unique message ID to prevent duplicates
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    console.log('🚀 Chat.handleSendMessage called:', { 
      messageId, 
      content: content.substring(0, 50), 
      type, 
      attachmentsCount: attachments?.length || 0,
      attachments: attachments?.map(a => a.file?.name || 'unknown')
    });
    
    try {
      setMessageSendingError(null);

      let fileUrl: string[] | undefined;
      let fileName: string[] | undefined;
      let fileSize: number[] | undefined;
      let mimeType: string[] | undefined;
      let attachmentData: any[] = [];

      // Handle file attachments if present
      if (attachments && attachments.length > 0) {
        try {
          console.log(`📁 Processing ${attachments.length} file(s) for single message`);
          
          // Upload all files and collect attachment data
          
          for (let i = 0; i < attachments.length; i++) {
            const file = attachments[i].file;
            console.log(`📁 Uploading file ${i + 1}/${attachments.length}: ${file.name}`);
            
            const uploadResponse = await MessageService.uploadFile(file);
            
            if (uploadResponse.success && uploadResponse.file) {
              attachmentData.push({
                file_url: uploadResponse.file.file_url,
                file_name: uploadResponse.file.file_name,
                file_size: uploadResponse.file.file_size,
                mime_type: uploadResponse.file.mime_type
              });
              
              console.log(`✅ File ${i + 1} uploaded successfully: ${uploadResponse.file.file_name}`);
            } else {
              throw new Error(uploadResponse.error || `File upload failed for ${file.name}`);
            }
          }
          
          // Determine message type based on file types
          if (attachmentData.length > 0) {
            const fileTypes = attachmentData.map(att => att.mime_type);
            const hasImages = fileTypes.some(mime => mime?.startsWith('image/'));
            const hasVideos = fileTypes.some(mime => mime?.startsWith('video/'));
            const hasAudio = fileTypes.some(mime => mime?.startsWith('audio/'));
            const hasDocuments = fileTypes.some(mime => 
              mime?.startsWith('application/') || mime?.startsWith('text/')
            );
            
            // Determine message type based on content
            if (hasImages && hasVideos) {
              type = 'file'; // Mixed media
            } else if (hasImages && hasAudio) {
              type = 'file'; // Mixed media
            } else if (hasVideos && hasAudio) {
              type = 'file'; // Mixed media
            } else if (hasImages && hasDocuments) {
              type = 'file'; // Mixed media
            } else if (hasImages) {
              type = 'image';
            } else if (hasVideos) {
              type = 'video';
            } else if (hasAudio) {
              type = 'audio';
            } else {
              type = 'file';
            }
          }
          
          // Store attachment data for the message - use first file for single file fields
          // For multiple files, we'll use the attachments array
          if (attachmentData.length > 0) {
            fileUrl = attachmentData[0].file_url;
            fileName = attachmentData[0].file_name;
            fileSize = attachmentData[0].file_size;
            mimeType = attachmentData[0].mime_type;
          }
          
          console.log(`📁 All files uploaded successfully. Attachment data:`, attachmentData);
          
        } catch (uploadError) {
          console.error('❌ File upload failed:', uploadError);
          setMessageSendingError(`File upload failed: ${uploadError instanceof Error ? uploadError.message : 'Unknown error'}`);
          return;
        }
      }

      // Create message data
      const messageData: MessageCreate = {
        content,
        receiver_id: selectedReceiverId,
        message_type: type,
        file_url: fileUrl,
        file_name: fileName,
        file_size: fileSize,
        mime_type: mimeType,
        attachments: attachmentData || []
      };
      
      // Send via WebSocket for real-time delivery
      if (isConnected) {
        const wsMessage = {
          type: 'send_message',
          message_id: messageId, // Add unique message ID
          content,
          receiver_id: selectedReceiverId,
          message_type: type,
          file_url: fileUrl,
          file_name: fileName,
          file_size: fileSize,
          mime_type: mimeType,
          attachments: attachmentData
        };
        
        console.log('📤 Sending WebSocket message:', wsMessage);
        sendWsMessage(wsMessage);
        
        // No need to invalidate queries - WebSocket will handle cache updates
      } else {
        // Fallback: if WebSocket is not connected, use React Query mutation
        await sendMessageMutation.mutateAsync(messageData);
      }
    } catch (error) {
      console.error('❌ Failed to send message:', error);
      setMessageSendingError(error instanceof Error ? error.message : 'Failed to send message');
    }
  }, [selectedReceiverId, user, isConnected, sendWsMessage, sendMessageMutation, queryClient]);


  // Handle load more messages
  const handleLoadMore = useCallback(async () => {
    if (hasNextPage && !isFetchingNextPage) {
      await fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);



  // Handle message editing
  const handleEditMessage = useCallback(async (messageId: string, newContent: string, fileData?: {
    file_url?: string;
    file_name?: string;
    file_size?: number;
    mime_type?: string;
    remove_files?: boolean;
  }) => {
    console.log('💾 Chat.handleEditMessage called with:', { messageId, newContent, fileData });
    try {
      // Import MessageService dynamically to avoid circular imports
      const { MessageService } = await import('../services/messageService');
      
      const updateData = {
        content: newContent,
        ...(fileData?.file_url && { file_url: [fileData.file_url] }),
        ...(fileData?.file_name && { file_name: [fileData.file_name] }),
        ...(fileData?.file_size && { file_size: [fileData.file_size] }),
        ...(fileData?.mime_type && { mime_type: [fileData.mime_type] }),
        ...(fileData?.remove_files !== undefined && { remove_files: fileData.remove_files })
      };
      
      console.log('💾 Calling MessageService.updateMessage with:', updateData);
      await MessageService.updateMessage(messageId, updateData);
      
      // Invalidate and refetch messages
      if (selectedReceiverId) {
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.messages.infinite(selectedReceiverId.toString()) 
        });
      }
      
      console.log('✅ Message updated successfully');
    } catch (error) {
      console.error('❌ Failed to update message:', error);
      setMessageSendingError(error instanceof Error ? error.message : 'Failed to update message');
    }
  }, [queryClient, selectedReceiverId]);

  // Handle message deletion
  const handleDeleteMessage = useCallback(async (messageId: string) => {
    console.log('Delete message:', messageId);
    try {
      // Import MessageService dynamically to avoid circular imports
      const { MessageService } = await import('../services/messageService');
      
      console.log('🗑️ Calling MessageService.deleteMessage with:', messageId);
      await MessageService.deleteMessage(messageId);
      
      // Invalidate and refetch messages
      if (selectedReceiverId) {
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.messages.infinite(selectedReceiverId.toString()) 
        });
      }
      
      console.log('✅ Message deleted successfully');
    } catch (error) {
      console.error('❌ Failed to delete message:', error);
      setMessageSendingError(error instanceof Error ? error.message : 'Failed to delete message');
    }
  }, [queryClient, selectedReceiverId]);

  // Handle reply to message
  const handleReplyToMessage = useCallback((messageId: string) => {
    // TODO: Implement reply functionality
    console.log('Reply to message:', messageId);
  }, []);

  // Handle logout
  const handleLogout = useCallback(() => {
    logout();
  }, [logout]);

  // Handle profile click
  const handleProfileClick = useCallback(() => {
    // TODO: Navigate to profile page
    console.log('Navigate to profile');
  }, []);

  // Handle new chat
  const handleNewChat = useCallback(() => {
    setIsUserSearchModalOpen(true);
  }, []);

  // Handle user selection from search modal
  const handleUserSelect = useCallback((selectedUser: UserSearchResult) => {
    // Create a virtual chat ID for the new conversation
    const virtualChatId = `conv_${selectedUser.id}`;
    
    // Set the selected chat with the new user
    setSelectedChat(virtualChatId, parseInt(selectedUser.id));
  }, [setSelectedChat]);

  // Auto-refresh chats when user comes online
  useEffect(() => {
    if (isAuthenticated && isConnected) {
      console.log('User authenticated and WebSocket connected');
    }
  }, [isAuthenticated, isConnected]);

  // Handle WebSocket connection errors
  useEffect(() => {
    if (wsError) {
      console.error('WebSocket error:', wsError);
    }
  }, [wsError]);

  // Show loading state
  if (chatsLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="text-lg mb-4">Loading chats...</div>
          <div className="text-sm text-gray-500">Fetching your conversations...</div>
        </div>
      </div>
    );
  }

  // Show error state
  if (chatsError) {
    console.error('❌ Chat component: Error loading chats:', chatsError);
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center max-w-md">
          <div className="text-red-500 text-lg mb-4">
            Error loading chats: {chatsError.message}
          </div>
          <div className="text-sm text-gray-500 mb-4">
            This might be due to authentication issues or network problems.
          </div>
          <div className="space-x-4">
            <button 
              onClick={() => window.location.reload()} 
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Retry
            </button>
            <button 
              onClick={() => logout()} 
              className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
            >
              Logout & Login Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ChatLayout
        user={user!}
        chats={chats}
        messages={messages}
        selectedChatId={selectedChatId}
        onChatSelect={handleChatSelect}
        onNewChat={handleNewChat}
        onSendMessage={handleSendMessage}
        onEditMessage={handleEditMessage}
        onDeleteMessage={handleDeleteMessage}
        onReplyToMessage={handleReplyToMessage}
        onLoadMore={handleLoadMore}
        onLogout={handleLogout}
        onProfileClick={handleProfileClick}
        hasMore={hasNextPage}
        isLoading={chatsLoading || messagesLoading}
        isMessageSending={sendMessageMutation.isPending}
        messageSendingError={messageSendingError}
        onClearMessageError={() => setMessageSendingError(null)}
        isWebSocketConnected={isConnected}
      />

      {/* User Search Modal */}
      <UserSearchModal
        isOpen={isUserSearchModalOpen}
        onClose={() => setIsUserSearchModalOpen(false)}
        onUserSelect={handleUserSelect}
        currentUserId={user?.id}
      />

    </>
  );
};
