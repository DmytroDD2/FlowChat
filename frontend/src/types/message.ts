/**
 * Message status types
 */
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

/**
 * Message type types
 */
export type MessageType = 'text' | 'image' | 'file' | 'audio' | 'video' | 'system';

/**
 * Message priority types
 */
export type MessagePriority = 'low' | 'normal' | 'high' | 'urgent';

/**
 * Message create interface
 */
export interface MessageCreate {
  content: string;
  message_type: MessageType;
  receiver_id: number;
  file_url?: string[];  // Updated to support multiple files
  file_name?: string[]; // Updated to support multiple files
  file_size?: number[]; // Updated to support multiple files
  mime_type?: string[];  // Updated to support multiple files
  attachments?: any[];
}

/**
 * Message update interface
 */
export interface MessageUpdate {
  content: string;
  edit_reason?: string;
  // File attachment fields for editing - support multiple files
  file_url?: string[];  // Updated to support multiple files
  file_name?: string[]; // Updated to support multiple files
  file_size?: number[]; // Updated to support multiple files
  mime_type?: string[];  // Updated to support multiple files
  // Flag to indicate if files should be removed
  remove_files?: boolean;
}

/**
 * Base message interface
 */
export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  type: MessageType;
  status: MessageStatus;
  priority: MessagePriority;
  isEdited: boolean;
  editedAt?: string;
  isDeleted: boolean;
  deletedAt?: string;
  replyToId?: string;
  createdAt: string;
  updatedAt: string;
  readBy: MessageReadReceipt[];
  attachments?: MessageAttachment[];
  metadata?: MessageMetadata;
  // File attachment fields from backend
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
}

/**
 * Message read receipt interface
 */
export interface MessageReadReceipt {
  userId: string;
  readAt: string;
  user: {
    id: string;
    username: string;
    avatar?: string;
  };
}

/**
 * Message attachment interface
 */
export interface MessageAttachment {
  id?: string;
  uuid?: string;
  messageId?: string;
  message_id?: number;
  fileName?: string;
  file_name?: string;
  original_name?: string;
  fileSize?: number;
  file_size?: number;
  mimeType?: string;
  mime_type?: string;
  url?: string;
  file_path?: string;
  thumbnailUrl?: string;
  thumbnail_path?: string;
  width?: number;
  height?: number;
  duration?: number; // for audio/video files
  createdAt?: string;
  created_at?: string;
}

/**
 * Message metadata interface
 */
export interface MessageMetadata {
  clientId?: string; // for optimistic updates
  deviceInfo?: string;
  ipAddress?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  tags?: string[];
  mentions?: string[]; // user IDs mentioned in the message
}

/**
 * Chat message interface (extends Message with additional chat-specific fields)
 */
export interface ChatMessage extends Message {
  sender: {
    id: string;
    username: string;
    avatar?: string;
    isOnline: boolean;
  };
  isOwn: boolean;
  showAvatar: boolean;
  showTimestamp: boolean;
  showDateSeparator: boolean;
}

/**
 * Message draft interface
 */
export interface MessageDraft {
  id: string;
  chatId: string;
  content: string;
  attachments?: File[];
  replyToId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Message search result interface
 */
export interface MessageSearchResult {
  message: Message;
  chat: {
    id: string;
    name: string;
    type: 'direct' | 'group';
  };
  sender: {
    id: string;
    username: string;
    avatar?: string;
  };
  highlightedContent: string;
  relevanceScore: number;
}

/**
 * Message reaction interface
 */
export interface MessageReaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
  user: {
    id: string;
    username: string;
    avatar?: string;
  };
}

/**
 * Typing indicator interface
 */
export interface TypingIndicator {
  chatId: string;
  userId: string;
  user: {
    id: string;
    username: string;
    avatar?: string;
  };
  startedAt: string;
  isTyping: boolean;
}

/**
 * Message filter interface
 */
export interface MessageFilter {
  chatId?: string;
  senderId?: string;
  type?: MessageType;
  status?: MessageStatus;
  dateFrom?: string;
  dateTo?: string;
  searchQuery?: string;
  hasAttachments?: boolean;
  isEdited?: boolean;
  isDeleted?: boolean;
}

/**
 * Message pagination interface
 */
export interface MessagePagination {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
  nextCursor?: string;
  prevCursor?: string;
}

/**
 * Message list response interface
 */
export interface MessageListResponse {
  messages: ChatMessage[];
  pagination: MessagePagination;
  unreadCount: number;
  lastReadMessageId?: string;
}
