import React, { useState, useCallback, useRef, useEffect } from 'react';
import { cn } from '../../utils/cn';
import { truncateText } from '../../utils/textUtils';
import { MessageInput } from '../chat/MessageInput';
import { MessageBubble } from '../chat/MessageBubble';
import { Avatar } from '../common/Avatar';
import type { User } from '../../types/user';
import type { Message } from '../../types/message';
import type { FilePreviewData } from '../../types/file';

interface Chat {
  id: string;
  name: string;
  lastMessage?: {
    content: string;
    timestamp: string;
    sender: string;
  };
  unreadCount: number;
  isOnline: boolean;
  avatar?: string;
}

interface ChatLayoutProps {
  user: User;
  chats: Chat[];
  messages: Message[];
  selectedChatId?: string;
  onChatSelect?: (chatId: string) => void;
  onNewChat?: () => void;
  onSendMessage?: (content: string, type?: 'text' | 'image' | 'file' | 'video' | 'audio', attachments?: FilePreviewData[]) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onReplyToMessage?: (messageId: string) => void;
  onLoadMore?: () => void;
  onLogout?: () => void;
  onProfileClick?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  isMessageSending?: boolean;
  messageSendingError?: string | null;
  onClearMessageError?: () => void;
  typingUsers?: Array<{
    id: string;
    username: string;
    avatar_url?: string;
  }>;
  isWebSocketConnected?: boolean;
  className?: string;
}

export const ChatLayout: React.FC<ChatLayoutProps> = ({
  user,
  chats,
  messages,
  selectedChatId,
  onChatSelect,
  onNewChat,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onReplyToMessage,
  onLoadMore,
  onLogout,
  onProfileClick,
  hasMore,
  isLoading,
  isMessageSending,
  messageSendingError,
  onClearMessageError,
  typingUsers,
  isWebSocketConnected,
  className
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  // Get selected chat info
  const selectedChat = chats.find(chat => chat.id === selectedChatId);
  
  
  const recipient = selectedChat ? {
    id: selectedChat.id,
    username: selectedChat.name,
    first_name: selectedChat.name.split(' ')[0] || selectedChat.name,
    last_name: selectedChat.name.split(' ').slice(1).join(' ') || '',
    avatar_url: selectedChat.avatar,
    is_online: selectedChat.isOnline
  } : undefined;

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (shouldAutoScroll && messagesContainerRef.current && messages.length > 0) {
      const container = messagesContainerRef.current;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages.length, shouldAutoScroll]);

  // Auto-scroll when messages change (for WebSocket updates)
  useEffect(() => {
    if (shouldAutoScroll && messagesContainerRef.current && messages.length > 0) {
      const container = messagesContainerRef.current;
      requestAnimationFrame(() => {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: 'smooth'
        });
      });
    }
  }, [messages, shouldAutoScroll]);

  // Handle scroll events to detect if user is at bottom
  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const target = event.target as HTMLDivElement;
    const threshold = 50;
    const isAtBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - threshold;
    setShouldAutoScroll(isAtBottom);
  }, []);

  // Enhanced message sending with autoscroll trigger
  const handleSendMessage = useCallback((content: string, type?: 'text' | 'image' | 'file' | 'video' | 'audio', attachments?: FilePreviewData[]) => {
    if (onSendMessage) {
      onSendMessage(content, type, attachments);
      // Trigger autoscroll after sending
      setShouldAutoScroll(true);
      setTimeout(() => {
        if (messagesContainerRef.current) {
          messagesContainerRef.current.scrollTo({
            top: messagesContainerRef.current.scrollHeight,
            behavior: 'smooth'
          });
        }
      }, 100);
    }
  }, [onSendMessage]);

  // Handle chat selection
  const handleChatSelect = useCallback((chatId: string) => {
    onChatSelect?.(chatId);
    // Close sidebar on mobile after selection
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, [onChatSelect]);

  // Handle search
  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    // In a real implementation, you'd filter chats or search messages
  }, []);

  // Toggle sidebar
  const toggleSidebar = useCallback(() => {
    setSidebarOpen(prev => !prev);
  }, []);

  return (
    <div className={cn('chat-layout', className)}>
      {/* Sidebar */}
      <div className="sidebar">
        {/* Sidebar Header */}
        <div className="sidebar-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h1>FlowChat</h1>
            <button
              onClick={onLogout}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: 'white',
                padding: '0.5rem',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: '600',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)';
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/>
              </svg>
              Logout
            </button>
          </div>
          <div className="user-info">
            <div className="user-avatar">
              {user.avatar_url ? (
                <img 
                  src={user.avatar_url.startsWith('http') ? user.avatar_url : `http://localhost:8000/${user.avatar_url}`} 
                  alt={user.username}
                
                  className="w-full h-full object-cover rounded-full"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const nextElement = e.currentTarget.nextElementSibling as HTMLElement;
                    if (nextElement) {
                      nextElement.style.display = 'flex';
                    }
                  }}
                />
              ) : null}
              <div 
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: user.avatar_url ? 'none' : 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '600',
                  fontSize: '0.875rem'
                }}
              >
                {user.first_name?.[0] || user.username[0].toUpperCase()}
              </div>
            </div>
            <div className="user-details">
              <h3>{user.first_name && user.last_name ? `${user.first_name} ${user.last_name}` : user.username}</h3>
              <p>@{user.username}</p>
              <div className="websocket-status" style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>
                <span style={{ color: isWebSocketConnected ? '#10b981' : '#ef4444' }}>
                  {isWebSocketConnected ? '🟢 Connected' : '🔴 Disconnected'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="search-container">
          <input
            type="text"
            placeholder="Search chats..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="search-input"
          />
        </div>

        {/* New Chat Button */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <button 
            onClick={() => {
              if (onNewChat) {
                onNewChat();
              } else {
                console.error('❌ onNewChat is not defined!');
                alert('New chat functionality not available');
              }
            }} 
            className={`w-full p-4 text-white border-none rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-200 shadow-md hover:shadow-lg ${
              onNewChat 
                ? 'bg-blue-500 hover:bg-blue-600 hover:-translate-y-0.5 cursor-pointer' 
                : 'bg-red-500 cursor-not-allowed'
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/>
            </svg>
            {onNewChat ? 'New Chat' : 'New Chat (Disabled)'}
          </button>
        </div>

        {/* Chat List */}
        <div className="chat-list">
          {chats.length === 0 ? (
            <div className="empty-chats-state">
              <div className="text-center p-4">
                <div className="text-gray-500 text-sm mb-2">No conversations yet</div>
                <div className="text-gray-400 text-xs">Start a new chat to begin messaging</div>
              </div>
            </div>
          ) : (
            chats.map((chat) => (
            <div
              key={chat.id}
              className={cn('chat-item', selectedChatId === chat.id && 'selected')}
              onClick={() => handleChatSelect(chat.id)}
            >
              <div className="chat-item-header">
                <div className="chat-avatar">
                  <Avatar
                    src={chat.avatar}
                    name={chat.name}
                    size="md"
                    variant="circle"
                    showStatus={true}
                    status={chat.isOnline ? 'online' : 'offline'}
                  />
                </div>
                <div className="chat-info">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>{chat.name}</h4>
                    {chat.isOnline && (
                      <span style={{
                        fontSize: '10px',
                        color: '#10b981',
                        fontWeight: '500',
                        backgroundColor: '#d1fae5',
                        padding: '2px 6px',
                        borderRadius: '4px'
                      }}>
                        Online
                      </span>
                    )}
                  </div>
                  <p style={{ 
                    margin: 0, 
                    fontSize: '12px', 
                    color: '#6b7280',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    {chat.lastMessage?.sender ? `${chat.lastMessage.sender}: ` : ''}
                    {truncateText(chat.lastMessage?.content || 'No messages yet', 25)}
                  </p>
                </div>
              </div>
              <div className="chat-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                <span style={{ fontSize: '11px', color: '#9ca3af' }}>
                  {chat.lastMessage?.timestamp ? new Date(chat.lastMessage.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
                </span>
                {chat.unreadCount > 0 && (
                  <span style={{
                    backgroundColor: '#3b82f6',
                    color: 'white',
                    fontSize: '10px',
                    fontWeight: '600',
                    borderRadius: '10px',
                    padding: '2px 6px',
                    minWidth: '18px',
                    textAlign: 'center'
                  }}>
                    {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                  </span>
                )}
              </div>
            </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="chat-main">
        {selectedChatId && recipient ? (
          <>
            {/* Chat Header */}
            <div className="chat-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ 
                  width: '40px', 
                  height: '40px', 
                  borderRadius: '50%', 
                  background: '#e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '600',
                  fontSize: '0.875rem',
                  position: 'relative'
                }}>
                  {recipient.avatar_url ? (
                    <img 
                      src={recipient.avatar_url.startsWith('http') ? recipient.avatar_url : `http://localhost:8000/${recipient.avatar_url}`} 
                      alt={recipient.username}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        objectFit: 'cover'
                      }}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const nextElement = e.currentTarget.nextElementSibling as HTMLElement;
                        if (nextElement) {
                          nextElement.style.display = 'flex';
                        }
                      }}
                    />
                  ) : null}
                  <div 
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      background: '#e2e8f0',
                      display: recipient.avatar_url ? 'none' : 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: '600',
                      fontSize: '0.875rem',
                      position: 'absolute',
                      top: 0,
                      left: 0
                    }}
                  >
                    {recipient.username[0].toUpperCase()}
                  </div>
                </div>
                <div>
                  <h2 className="chat-title">{recipient.username}</h2>
                  <p className="chat-subtitle">
                    {recipient.is_online ? 'Online' : 'Offline'}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div 
              ref={messagesContainerRef}
              className="messages-container" 
              style={{ 
                flex: 1, 
                padding: '1rem', 
                overflowY: 'auto', 
                backgroundColor: '#f8fafc',
                display: 'flex',
                flexDirection: 'column'
              }}
              onScroll={handleScroll}
            >
              {messages.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {messages
                    .filter((message, index, self) => 
                      // Remove duplicates based on message ID
                      index === self.findIndex(m => m.id === message.id)
                    )
                    .map((message) => {
                      return (
                        <MessageBubble
                          key={message.id}
                          message={message}
                          currentUser={user}
                          onEdit={onEditMessage}
                          onDelete={onDeleteMessage}
                          onReply={onReplyToMessage}
                        />
                      );
                    })}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <svg fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <h3>No messages yet</h3>
                  <p>Start the conversation by sending a message!</p>
                </div>
              )}
            </div>

            {/* Message Input */}
            <div className="message-input-container">
              <MessageInput
                onSendMessage={handleSendMessage}
                placeholder={`Message ${recipient?.username || 'someone'}...`}
                disabled={!selectedChat || isLoading}
                isLoading={isMessageSending}
                error={messageSendingError}
                onClearError={onClearMessageError}
              />
            </div>
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
        </svg>
            </div>
            <h3>Welcome to FlowChat</h3>
            <p>Select a chat to start messaging</p>
          </div>
        )}
      </div>
    </div>
  );
};