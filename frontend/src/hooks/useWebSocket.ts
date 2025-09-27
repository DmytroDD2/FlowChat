import { useCallback, useRef, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../providers/QueryProvider';
import type { Message } from '../types/message';

interface TypingUser {
  id: string;
  username: string;
  avatar_url?: string;
}

interface WebSocketMessage {
  type: 'message' | 'typing' | 'user_online' | 'user_offline' | 'message_edited' | 'message_deleted' | 'pong' | 'connection_established' | 'error' | 'new_message' | 'message_delivered' | 'user_status_update';
  data?: any;
  message?: any; // For new_message type
  user_id?: number;
  is_online?: boolean;
  message_id?: number;
  status?: string;
  connection_id?: string;
  recovery_token?: string;
}

interface UseWebSocketQueryProps {
  url: string;
  token?: string;
  enabled?: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  currentUserId?: string; // Add current user ID
}

interface UseWebSocketQueryReturn {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  sendMessage: (message: any) => void;
  sendTyping: (isTyping: boolean) => void;
  reconnect: () => void;
  disconnect: () => void;
  // Typing functionality
  typingUsers: TypingUser[];
  isTyping: boolean;
  setTyping: (isTyping: boolean) => void;
  addTypingUser: (user: TypingUser) => void;
  removeTypingUser: (userId: string) => void;
  clearTypingUsers: () => void;
}

/**
 * Enhanced WebSocket hook that integrates with React Query cache
 */
export const useWebSocketQuery = ({
  url,
  token,
  enabled = true,
  onConnect,
  onDisconnect,
  reconnectInterval = 5000,
  maxReconnectAttempts = 5,
  currentUserId
}: UseWebSocketQueryProps): UseWebSocketQueryReturn => {
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const processedMessagesRef = useRef<Set<string>>(new Set());
  
  // Typing state
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const userTypingTimeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  
  // Use refs for callback functions to prevent infinite re-renders
  const onConnectRef = useRef<typeof onConnect>(onConnect);
  const onDisconnectRef = useRef<typeof onDisconnect>(onDisconnect);

  // Update refs when callbacks change
  useEffect(() => {
    onConnectRef.current = onConnect;
    onDisconnectRef.current = onDisconnect;
  }, [onConnect, onDisconnect]);

  // Handle new message from WebSocket
  const handleNewMessage = useCallback((message: Message) => {
    console.log('🔄 handleNewMessage called with:', message);
    
    // Check if message was already processed to prevent duplicates
    if (processedMessagesRef.current.has(message.id)) {
      console.log('🔄 Message already processed, skipping:', message.id);
      return;
    }
    
    // Mark message as processed
    processedMessagesRef.current.add(message.id);
    
    // Add message to the appropriate chat's cache
    const chatId = message.chatId;
    const queryKey = queryKeys.messages.infinite(chatId);
    console.log('🔄 Updating cache for chatId:', chatId, 'queryKey:', queryKey);
    
    queryClient.setQueryData(queryKey, (old: any) => {
      console.log('🔄 Current cache data:', old);
      if (!old) {
        console.log('🔄 No cache data found, creating new cache entry');
        // Create a new cache entry with the message
        return {
          pages: [{
            messages: [message],
            nextPage: undefined,
            hasMore: false
          }],
          pageParams: [1]
        };
      }
      
      // Check if message already exists to avoid duplicates
      const messageExists = old.pages.some((page: any) =>
        page.messages.some((msg: Message) => msg.id === message.id)
      );
      
      if (messageExists) {
        console.log('🔄 Message already exists, skipping duplicate');
        return old;
      }
      
      console.log('🔄 Adding new message to cache');
      const newPages = [...old.pages];
      if (newPages.length > 0) {
        // Add to the last page (most recent messages)
        const lastPageIndex = newPages.length - 1;
        newPages[lastPageIndex] = {
          ...newPages[lastPageIndex],
          messages: [...newPages[lastPageIndex].messages, message],
        };
        console.log('🔄 Updated last page with new message');
      }
      
      const updatedCache = {
        ...old,
        pages: newPages,
      };
      console.log('🔄 Updated cache:', updatedCache);
      return updatedCache;
    });

    // Update chat list to show new message
    console.log('🔄 Updating chat list');
    queryClient.setQueryData(queryKeys.chats.lists(), (old: any) => {
      console.log('🔄 Current chat list:', old);
      if (!old) return old;
      
      return old.map((chat: any) => {
        if (chat.id === message.chatId || chat.participants?.some((p: any) => p.id === message.senderId)) {
          console.log('🔄 Updating chat:', chat.id);
          return {
            ...chat,
            last_message: {
              id: message.id,
              content: message.content,
              sender_id: message.senderId,
              sender_username: '', // TODO: Get username from user service
              created_at: message.createdAt,
              type: message.type,
            },
            unread_count: chat.id === message.chatId ? chat.unread_count : chat.unread_count + 1,
            updated_at: message.createdAt,
          };
        }
        return chat;
      });
    });
  }, [queryClient]);

  // Handle message edit from WebSocket
  const handleMessageEdited = useCallback((messageId: string, content: string, chatId: string) => {
    // Update message in cache
    queryClient.setQueryData(queryKeys.messages.infinite(chatId), (old: any) => {
      if (!old) return old;
      
      const newPages = old.pages.map((page: any) => ({
        ...page,
        messages: page.messages.map((msg: Message) =>
          msg.id === messageId
            ? { ...msg, content, edited_at: new Date().toISOString() }
            : msg
        ),
      }));
      
      return {
        ...old,
        pages: newPages,
      };
    });
  }, [queryClient]);

  // Handle message deletion from WebSocket
  const handleMessageDeleted = useCallback((messageId: string, chatId: string) => {
    // Remove message from cache
    queryClient.setQueryData(queryKeys.messages.infinite(chatId), (old: any) => {
      if (!old) return old;
      
      const newPages = old.pages.map((page: any) => ({
        ...page,
        messages: page.messages.filter((msg: Message) => msg.id !== messageId),
      }));
      
      return {
        ...old,
        pages: newPages,
      };
    });
  }, [queryClient]);

  // Handle user online status change
  const handleUserOnline = useCallback((userId: string) => {
    console.log('🟢 User came online:', userId);
    
    // Update user activity in cache
    queryClient.setQueryData(queryKeys.users.activity(userId), (old: any) => {
      if (!old) return old;
      return {
        ...old,
        isOnline: true,
        status: 'online',
        lastSeen: new Date().toISOString(),
      };
    });

    // Update online users list
    queryClient.invalidateQueries({ queryKey: queryKeys.users.online() });
    
    // Update chat list to reflect online status
    queryClient.setQueryData(queryKeys.chats.lists(), (old: any) => {
      if (!old) return old;
      return old.map((chat: any) => {
        // Check if this chat is with the user who came online
        if (chat.participants?.some((p: any) => p.id === userId) || 
            chat.id === `conv_${userId}` || 
            chat.id === userId) {
          console.log('🟢 Updating chat online status for user:', userId);
          return {
            ...chat,
            is_online: true,
            isOnline: true  // Also update the camelCase version for Sidebar compatibility
          };
        }
        return chat;
      });
    });
  }, [queryClient]);

  // Handle user offline status change
  const handleUserOffline = useCallback((userId: string) => {
    console.log('🔴 User went offline:', userId);
    
    // Update user activity in cache
    queryClient.setQueryData(queryKeys.users.activity(userId), (old: any) => {
      if (!old) return old;
      return {
        ...old,
        isOnline: false,
        status: 'offline',
        lastSeen: new Date().toISOString(),
      };
    });

    // Update online users list
    queryClient.invalidateQueries({ queryKey: queryKeys.users.online() });
    
    // Update chat list to reflect offline status
    queryClient.setQueryData(queryKeys.chats.lists(), (old: any) => {
      if (!old) return old;
      return old.map((chat: any) => {
        // Check if this chat is with the user who went offline
        if (chat.participants?.some((p: any) => p.id === userId) || 
            chat.id === `conv_${userId}` || 
            chat.id === userId) {
          console.log('🔴 Updating chat offline status for user:', userId);
          return {
            ...chat,
            is_online: false,
            isOnline: false  // Also update the camelCase version for Sidebar compatibility
          };
        }
        return chat;
      });
    });
  }, [queryClient]);

  // Handle typing indicator
  const handleTyping = useCallback((userId: string, isTyping: boolean) => {
    // You can store typing indicators in a separate query or context
    // For now, we'll just log it - you might want to create a typing query
    console.log(`User ${userId} is ${isTyping ? 'typing' : 'not typing'}`);
  }, []);

  // Connect to WebSocket
  const connect = useCallback(async () => {
    if (!enabled || !token) {
      return;
    }

    // Check if already connected or connecting
    if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) {
      return;
    }

    // For WebSocket, we use user ID as token (backend expects this)
    // No need to check JWT expiration for WebSocket connection

    setIsConnecting(true);
    setError(null);

    try {
      const wsUrl = token ? `${url}?token=${token}` : url;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('🔌 WebSocket connected successfully');
        setIsConnected(true);
        setIsConnecting(false);
        setError(null);
        setReconnectAttempts(0);
        onConnectRef.current?.();

        // Start heartbeat
        heartbeatIntervalRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 30000);
      };

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          console.log('📨 WebSocket message received:', message);
          
          switch (message.type) {
            case 'message':
              handleNewMessage(message.data);
              break;
            case 'typing':
              handleTyping(message.data.userId, message.data.isTyping);
              break;
            case 'user_online':
              handleUserOnline(message.data.userId);
              break;
            case 'user_offline':
              handleUserOffline(message.data.userId);
              break;
            case 'message_edited':
              handleMessageEdited(
                message.data.messageId, 
                message.data.content, 
                message.data.chatId
              );
              break;
            case 'message_deleted':
              handleMessageDeleted(
                message.data.messageId, 
                message.data.chatId
              );
              break;
            case 'pong':
              // Heartbeat response
              break;
            case 'connection_established':
              break;
            case 'new_message':
              // Handle new message received via WebSocket
              console.log('📨 New message received via WebSocket:', message);
              console.log('📨 Message data:', message.data);
              // The backend sends the message data directly under the 'message' key
              console.log('📨 Checking message.message:', message.message);
              
              if (message.message) {
                const messageData = message.message;
                console.log('📨 Processing message data:', messageData);
                // Transform the backend message format to frontend format
                const transformedMessage: Message = {
                  id: messageData.id.toString(),
                  content: messageData.content,
                  senderId: messageData.sender_id.toString(),
                  receiverId: messageData.receiver_id.toString(),
                  chatId: currentUserId === messageData.sender_id.toString() 
                    ? messageData.receiver_id.toString() // If current user is sender, chat with receiver
                    : messageData.sender_id.toString(), // If current user is receiver, chat with sender
                  type: messageData.message_type,
                  fileUrl: messageData.file_url,
                  fileName: messageData.file_name,
                  fileSize: messageData.file_size,
                  mimeType: messageData.mime_type,
                  status: messageData.status,
                  isEdited: messageData.is_edited,
                  editedAt: messageData.edited_at,
                  isDeleted: messageData.is_deleted,
                  deletedAt: messageData.deleted_at,
                  sentAt: messageData.sent_at,
                  deliveredAt: messageData.delivered_at,
                  readAt: messageData.read_at,
                  createdAt: messageData.created_at,
                  updatedAt: messageData.updated_at,
                  attachments: messageData.attachments || [], // Handle attachments from WebSocket
                  replyToId: null, // TODO: Handle replies if needed
                };
                handleNewMessage(transformedMessage);
              } else {
                console.warn('📨 No message data found in WebSocket message:', message);
              }
              break;
            case 'message_sent':
              // Handle message sent confirmation
              console.log('✅ Message sent confirmation:', message.data);
              break;
            case 'message_delivered':
              // Handle message delivery confirmation
              console.log('✅ Message delivered confirmation:', message);
              break;
            case 'user_status_update':
              // Handle user online/offline status updates
              console.log('👤 User status update:', message);
              if (message.user_id && message.is_online !== undefined) {
                if (message.is_online) {
                  handleUserOnline(message.user_id.toString());
                } else {
                  handleUserOffline(message.user_id.toString());
                }
              }
              break;
            case 'error':
              const errorMessage = message.data?.message || message.data?.error || 'WebSocket error occurred';
              console.error('WebSocket error message:', errorMessage, message.data);
              setError(errorMessage);
              break;
            default:
              console.warn('Unknown WebSocket message type:', message.type);
          }
        } catch (err) {
          console.error('Failed to parse WebSocket message:', err);
        }
      };

      ws.onclose = (event) => {
        setIsConnected(false);
        setIsConnecting(false);
        onDisconnectRef.current?.();

        // Clear heartbeat
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current);
        }
        
        // Clear processed messages to prevent memory leaks
        processedMessagesRef.current.clear();

        // Attempt to reconnect if not a clean close
        if (event.code !== 1000 && reconnectAttempts < maxReconnectAttempts) {
          setReconnectAttempts(prev => prev + 1);
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, reconnectInterval);
        }
      };

      ws.onerror = (event) => {
        console.error('WebSocket error:', event);
        console.error('WebSocket readyState:', ws.readyState);
        console.error('WebSocket URL:', ws.url);
        
        // Don't set error if the connection is already closed (common in dev mode)
        if (ws.readyState !== WebSocket.CLOSED) {
          setError('WebSocket connection error');
        }
        setIsConnecting(false);
      };

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to WebSocket');
      setIsConnecting(false);
    }
  }, [url, token, enabled, reconnectInterval, maxReconnectAttempts, handleNewMessage, handleMessageEdited, handleMessageDeleted, handleUserOnline, handleUserOffline, handleTyping]);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close(1000, 'User disconnected');
      wsRef.current = null;
    }
    setIsConnected(false);
    setIsConnecting(false);
    
    // Clear processed messages
    processedMessagesRef.current.clear();
  }, []);

  // Send message through WebSocket
  const sendMessage = useCallback((message: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket is not connected');
    }
  }, []);

  // Send typing indicator
  const sendTyping = useCallback((isTyping: boolean) => {
    sendMessage({
      type: 'typing',
      data: { isTyping }
    });
  }, [sendMessage]);

  // Reconnect manually
  const reconnect = useCallback(() => {
    disconnect();
    setReconnectAttempts(0);
    connect();
  }, [disconnect, connect]);

  // Connect on mount and when URL/token/enabled changes
  useEffect(() => {
    if (enabled && token) {
      // Add a small delay to prevent rapid reconnections in development mode
      const timeoutId = setTimeout(() => {
        connect();
      }, 100);
      
      return () => {
        clearTimeout(timeoutId);
        disconnect();
      };
    } else {
      disconnect();
      return;
    }
  }, [enabled, url, token, connect, disconnect]);

  // ========== TYPING FUNCTIONALITY ==========

  // Remove a typing user (defined first to avoid hoisting issues)
  const removeTypingUser = useCallback((userId: string) => {
    setTypingUsers(prev => prev.filter(u => u.id !== userId));

    // Clear timeout for this user
    const timeout = userTypingTimeoutsRef.current.get(userId);
    if (timeout) {
      clearTimeout(timeout);
      userTypingTimeoutsRef.current.delete(userId);
    }
  }, []);

  // Update typing state
  const setTyping = useCallback((typing: boolean) => {
    setIsTyping(typing);
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing indicator
    if (typing) {
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
      }, 1000);
    }
  }, []);

  // Add a typing user
  const addTypingUser = useCallback((user: TypingUser) => {
    setTypingUsers(prev => {
      // Don't add if user is already typing
      if (prev.some(u => u.id === user.id)) {
        return prev;
      }
      return [...prev, user];
    });

    // Clear existing timeout for this user
    const existingTimeout = userTypingTimeoutsRef.current.get(user.id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    // Set timeout to remove user from typing list
    const timeout = setTimeout(() => {
      removeTypingUser(user.id);
    }, 1000);

    userTypingTimeoutsRef.current.set(user.id, timeout);
  }, [removeTypingUser]);

  // Clear all typing users
  const clearTypingUsers = useCallback(() => {
    setTypingUsers([]);

    // Clear all timeouts
    userTypingTimeoutsRef.current.forEach(timeout => clearTimeout(timeout));
    userTypingTimeoutsRef.current.clear();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      userTypingTimeoutsRef.current.forEach(timeout => clearTimeout(timeout));
      userTypingTimeoutsRef.current.clear();
    };
  }, []);

  return {
    isConnected,
    isConnecting,
    error,
    sendMessage,
    sendTyping,
    reconnect,
    disconnect,
    // Typing functionality
    typingUsers,
    isTyping,
    setTyping,
    addTypingUser,
    removeTypingUser,
    clearTypingUsers,
  };
};

