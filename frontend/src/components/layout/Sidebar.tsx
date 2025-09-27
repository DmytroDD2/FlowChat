import React, { useState, useCallback } from 'react';
import { cn } from '../../utils/cn';
import { getAvatarUrl } from '../../utils/fileUrl';
import { truncateText } from '../../utils/textUtils';
import { Avatar } from '../common/Avatar';
import type { User } from '../../types/user';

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

interface SidebarProps {
  user: User;
  chats: Chat[];
  selectedChatId?: string;
  onChatSelect?: (chatId: string) => void;
  onNewChat?: () => void;
  onSearch?: (query: string) => void;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  chats,
  selectedChatId,
  onChatSelect,
  onNewChat,
  onSearch,
  className
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  // Handle search
  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    if (onSearch) {
      onSearch(query);
    }
  }, [onSearch]);

  // Filter chats based on search
  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    chat.lastMessage?.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Format last message time
  const formatLastMessageTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  return (
    <div className={cn('flex flex-col h-full bg-gray-50 border-r border-gray-200', className)}>
      {/* User Profile Section */}
      <div className="flex-shrink-0 p-4 border-b border-gray-200 bg-white">
        <div className="flex items-center space-x-3">
          <div className="relative w-10 h-10 bg-gray-300 rounded-full overflow-hidden" style={{width: '40px', height: '40px'}}>
            {user.avatar_url ? (
              <img
                src={getAvatarUrl(user.avatar_url)}
                alt={user.username}
                className="absolute inset-0 w-full h-full object-cover"
                style={{width: '40px', height: '40px'}}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-gray-600 font-medium">
                  {user.username.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-medium text-gray-900 truncate">
              {user.first_name} {user.last_name}
            </h3>
            <p className="text-xs text-gray-500 truncate">
              @{user.username}
            </p>
          </div>
        </div>
      </div>

      {/* Search and New Chat Section */}
      <div className="flex-shrink-0 p-4 space-y-3">
        {/* Search Bar */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search chats..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
        </div>

        {/* New Chat Button */}
        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>New Chat</span>
        </button>
      </div>

      {/* Chats List */}
      <div className="flex-1 overflow-y-auto">
        {filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <svg className="w-12 h-12 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <h3 className="text-sm font-medium text-gray-900 mb-1">No chats found</h3>
            <p className="text-xs text-gray-500">
              {searchQuery ? 'Try a different search term' : 'Start a new conversation'}
            </p>
          </div>
        ) : (
          <div className="space-y-1 p-2">
            {filteredChats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => onChatSelect?.(chat.id)}
                className={cn(
                  'w-full flex items-center space-x-3 p-3 rounded-lg text-left transition-colors',
                  selectedChatId === chat.id
                    ? 'bg-blue-100 text-blue-900'
                    : 'hover:bg-gray-100 text-gray-900'
                )}
              >
                {/* Chat Avatar */}
                <div className="relative flex-shrink-0">
                  <Avatar
                    src={chat.avatar}
                    name={chat.name}
                    size="md"
                    variant="circle"
                    showStatus={true}
                    status={chat.isOnline ? 'online' : 'offline'}
                  />
                </div>

                {/* Chat Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium truncate">{chat.name}</h4>
                    {chat.lastMessage && (
                      <span className="text-xs text-gray-500 flex-shrink-0 ml-2">
                        {formatLastMessageTime(chat.lastMessage.timestamp)}
                      </span>
                    )}
                  </div>
                  {chat.lastMessage && (
                    <p className="text-xs text-gray-500 truncate mt-1">
                      {chat.lastMessage.sender}: {truncateText(chat.lastMessage.content, 30)}
                    </p>
                  )}
                </div>

                {/* Unread Count */}
                {chat.unreadCount > 0 && (
                  <div className="flex-shrink-0">
                    <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-blue-500 rounded-full">
                      {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                    </span>
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};


