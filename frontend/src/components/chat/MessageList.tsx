import React, { useEffect, useRef, useCallback } from 'react';
import { cn } from '../../utils/cn';
import { MessageBubble } from './MessageBubble';
import type { Message } from '../../types/message';
import type { User } from '../../types/user';

interface MessageListProps {
  messages: Message[];
  currentUser: User;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onReplyToMessage?: (messageId: string) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  className?: string;
  triggerScroll?: boolean; // New prop to trigger scroll from parent
}


export const MessageList: React.FC<MessageListProps> = ({
  messages = [],
  currentUser,
  onEditMessage,
  onDeleteMessage,
  onReplyToMessage,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  className,
  triggerScroll = false
}) => {
  // Additional safety checks
  const safeMessages = Array.isArray(messages) ? messages : [];
  const safeCurrentUser = currentUser || { id: '', username: '', email: '' };
  const safeOnEditMessage = onEditMessage || (() => {});
  const safeOnDeleteMessage = onDeleteMessage || (() => {});
  const safeOnReplyToMessage = onReplyToMessage || (() => {});
  
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = React.useState(true);
  const [shouldAutoScroll, setShouldAutoScroll] = React.useState(true);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (shouldAutoScroll && containerRef.current) {
      const scrollContainer = containerRef.current.querySelector('.overflow-y-auto');
      if (scrollContainer) {
        // Use smooth scrolling for better UX
        scrollContainer.scrollTo({
          top: scrollContainer.scrollHeight,
          behavior: 'smooth'
        });
      }
    }
  }, [messages.length, shouldAutoScroll]);

  // Additional effect to handle message content changes (for WebSocket updates)
  useEffect(() => {
    if (shouldAutoScroll && containerRef.current && messages.length > 0) {
      const scrollContainer = containerRef.current.querySelector('.overflow-y-auto');
      if (scrollContainer) {
        // Small delay to ensure DOM is updated
        setTimeout(() => {
          scrollContainer.scrollTo({
            top: scrollContainer.scrollHeight,
            behavior: 'smooth'
          });
        }, 100);
      }
    }
  }, [messages, shouldAutoScroll]);

  // Effect to handle triggerScroll prop (for manual scroll triggers)
  useEffect(() => {
    if (triggerScroll && containerRef.current) {
      const scrollContainer = containerRef.current.querySelector('.overflow-y-auto');
      if (scrollContainer) {
        scrollContainer.scrollTo({
          top: scrollContainer.scrollHeight,
          behavior: 'smooth'
        });
        setShouldAutoScroll(true);
      }
    }
  }, [triggerScroll]);

  // Effect to auto-scroll when messages change (for WebSocket updates)
  useEffect(() => {
    if (shouldAutoScroll && containerRef.current && messages.length > 0) {
      const scrollContainer = containerRef.current.querySelector('.overflow-y-auto');
      if (scrollContainer) {
        // Use requestAnimationFrame for better performance
        requestAnimationFrame(() => {
          scrollContainer.scrollTo({
            top: scrollContainer.scrollHeight,
            behavior: 'smooth'
          });
        });
      }
    }
  }, [messages, shouldAutoScroll]);

  // Check if user is at bottom
  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const target = event.target as HTMLDivElement;
    const threshold = 50; // Increased threshold for better detection
    const isAtBottomNow = target.scrollTop + target.clientHeight >= target.scrollHeight - threshold;
    
    setIsAtBottom(isAtBottomNow);
    setShouldAutoScroll(isAtBottomNow);

    // Load more messages when scrolling to top
    if (target.scrollTop === 0 && hasMore && !isLoading && onLoadMore) {
      onLoadMore();
    }
  }, [hasMore, isLoading, onLoadMore]);

  // Scroll to bottom function
  const scrollToBottom = useCallback(() => {
    if (containerRef.current) {
      const scrollContainer = containerRef.current.querySelector('.overflow-y-auto');
      if (scrollContainer) {
        scrollContainer.scrollTo({
          top: scrollContainer.scrollHeight,
          behavior: 'smooth'
        });
        setShouldAutoScroll(true);
      }
    }
  }, []);

  // Handle new message
  const handleNewMessage = useCallback(() => {
    if (isAtBottom) {
      scrollToBottom();
    }
  }, [isAtBottom, scrollToBottom]);

  // Scroll to bottom button
  const ScrollToBottomButton = () => {
    if (isAtBottom) return null;

    return (
      <button
        onClick={scrollToBottom}
        className="fixed bottom-20 right-4 p-3 bg-blue-500 text-white rounded-full shadow-lg hover:bg-blue-600 transition-colors z-10"
        title="Scroll to bottom"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      </button>
    );
  };

  // Loading indicator
  const LoadingIndicator = () => {
    if (!isLoading) return null;

    return (
      <div className="flex justify-center py-4">
        <div className="flex items-center space-x-2 text-gray-500">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
          <span className="text-sm">Loading messages...</span>
        </div>
      </div>
    );
  };

  // Empty state
  if (messages.length === 0 && !isLoading) {
    return (
      <div className={cn('flex-1 flex items-center justify-center', className)}>
        <div className="text-center text-gray-500">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <h3 className="text-lg font-medium mb-2">No messages yet</h3>
          <p className="text-sm">Start the conversation by sending a message!</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex-1 relative', className)}>
      {/* Loading indicator at top */}
      <LoadingIndicator />

      {/* Message list */}
      <div ref={containerRef} className="h-full">
        {safeMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-gray-500">No messages yet</p>
              <p className="text-sm text-gray-400">Start the conversation!</p>
            </div>
          </div>
        ) : (
          <div 
            className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
            onScroll={handleScroll}
          >
            {safeMessages.map((message, index) => (
              <div key={message.id || index} className="px-4 py-1">
                <MessageBubble
                  message={message}
                  currentUser={safeCurrentUser}
                  onEdit={safeOnEditMessage}
                  onDelete={safeOnDeleteMessage}
                  onReply={safeOnReplyToMessage}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scroll to bottom button */}
      <ScrollToBottomButton />
    </div>
  );
};


