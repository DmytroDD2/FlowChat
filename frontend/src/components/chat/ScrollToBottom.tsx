import React, { useState, useEffect, useRef, useCallback } from 'react';
import { cn } from '../../utils/cn';

interface ScrollToBottomProps {
  isAtBottom: boolean;
  onScrollToBottom: () => void;
  unreadCount?: number;
  showUnreadIndicator?: boolean;
  position?: 'fixed' | 'absolute';
  className?: string;
}

interface ScrollToBottomButtonProps {
  onClick: () => void;
  unreadCount?: number;
  showUnreadIndicator?: boolean;
  className?: string;
}

const ScrollToBottomButton: React.FC<ScrollToBottomButtonProps> = ({
  onClick,
  unreadCount = 0,
  showUnreadIndicator = true,
  className
}) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'relative p-3 bg-blue-500 text-white rounded-full shadow-lg',
        'hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
        'transition-all duration-200 transform hover:scale-105',
        className
      )}
      title={unreadCount > 0 ? `${unreadCount} unread messages` : 'Scroll to bottom'}
    >
      {/* Main scroll icon */}
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
      </svg>

      {/* Unread count indicator */}
      {showUnreadIndicator && unreadCount > 0 && (
        <div className="absolute -top-1 -right-1 min-w-[20px] h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1">
          {unreadCount > 99 ? '99+' : unreadCount}
        </div>
      )}

      {/* Pulse animation for new messages */}
      {unreadCount > 0 && (
        <div className="absolute inset-0 bg-blue-400 rounded-full animate-ping opacity-20"></div>
      )}
    </button>
  );
};

export const ScrollToBottom: React.FC<ScrollToBottomProps> = ({
  isAtBottom,
  onScrollToBottom,
  unreadCount = 0,
  showUnreadIndicator = true,
  position = 'fixed',
  className
}) => {
  if (isAtBottom) return null;

  const positionClasses = {
    fixed: 'fixed bottom-4 right-4',
    absolute: 'absolute bottom-4 right-4'
  };

  return (
    <div className={cn(positionClasses[position], 'z-10', className)}>
      <ScrollToBottomButton
        onClick={onScrollToBottom}
        unreadCount={unreadCount}
        showUnreadIndicator={showUnreadIndicator}
      />
    </div>
  );
};

// Enhanced scroll to bottom with auto-hide
interface AutoHideScrollToBottomProps {
  isAtBottom: boolean;
  onScrollToBottom: () => void;
  unreadCount?: number;
  showUnreadIndicator?: boolean;
  autoHideDelay?: number;
  position?: 'fixed' | 'absolute';
  className?: string;
}

export const AutoHideScrollToBottom: React.FC<AutoHideScrollToBottomProps> = ({
  isAtBottom,
  onScrollToBottom,
  unreadCount = 0,
  showUnreadIndicator = true,
  autoHideDelay = 3000,
  position = 'fixed',
  className
}) => {
  const [isVisible, setIsVisible] = useState(!isAtBottom);
  const timeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (isAtBottom) {
      setIsVisible(false);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    } else {
      setIsVisible(true);
      
      // Auto-hide after delay
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      timeoutRef.current = setTimeout(() => {
        setIsVisible(false);
      }, autoHideDelay);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [isAtBottom, autoHideDelay]);

  if (!isVisible) return null;

  return (
    <ScrollToBottom
      isAtBottom={isAtBottom}
      onScrollToBottom={onScrollToBottom}
      unreadCount={unreadCount}
      showUnreadIndicator={showUnreadIndicator}
      position={position}
      className={cn('transition-opacity duration-300', className)}
    />
  );
};

// Scroll to bottom hook for managing scroll state
interface UseScrollToBottomProps {
  containerRef: React.RefObject<HTMLElement>;
  threshold?: number;
  onScrollToBottom?: () => void;
}

export const useScrollToBottom = ({
  containerRef,
  threshold = 100,
  onScrollToBottom
}: UseScrollToBottomProps) => {
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastScrollTopRef = useRef(0);

  const checkIfAtBottom = useCallback(() => {
    if (!containerRef.current) return;

    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottomNow = scrollTop + clientHeight >= scrollHeight - threshold;
    
    setIsAtBottom(isAtBottomNow);

    // Count unread messages when scrolling up
    if (scrollTop < lastScrollTopRef.current && isAtBottomNow) {
      setUnreadCount(0);
    }

    lastScrollTopRef.current = scrollTop;
  }, [containerRef, threshold]);

  const scrollToBottom = useCallback(() => {
    if (!containerRef.current) return;

    containerRef.current.scrollTo({
      top: containerRef.current.scrollHeight,
      behavior: 'smooth'
    });

    setUnreadCount(0);
    setIsAtBottom(true);
    onScrollToBottom?.();
  }, [containerRef, onScrollToBottom]);

  const handleScroll = useCallback(() => {
    checkIfAtBottom();
  }, [checkIfAtBottom]);

  const incrementUnreadCount = useCallback(() => {
    if (!isAtBottom) {
      setUnreadCount(prev => prev + 1);
    }
  }, [isAtBottom]);

  const resetUnreadCount = useCallback(() => {
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('scroll', handleScroll, { passive: true });
    
    // Initial check
    checkIfAtBottom();

    return () => {
      container.removeEventListener('scroll', handleScroll);
    };
  }, [handleScroll, checkIfAtBottom]);

  return {
    isAtBottom,
    unreadCount,
    scrollToBottom,
    incrementUnreadCount,
    resetUnreadCount
  };
};

// Scroll to bottom with message preview
interface ScrollToBottomWithPreviewProps {
  isAtBottom: boolean;
  onScrollToBottom: () => void;
  unreadCount?: number;
  latestMessage?: {
    content: string;
    sender: string;
    timestamp: string;
  };
  showPreview?: boolean;
  className?: string;
}

export const ScrollToBottomWithPreview: React.FC<ScrollToBottomWithPreviewProps> = ({
  isAtBottom,
  onScrollToBottom,
  unreadCount = 0,
  latestMessage,
  showPreview = true,
  className
}) => {
  if (isAtBottom) return null;

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'now';
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h`;
    return date.toLocaleDateString();
  };

  return (
    <div className={cn('fixed bottom-4 right-4 z-10', className)}>
      {/* Message Preview */}
      {showPreview && latestMessage && unreadCount > 0 && (
        <div className="mb-2 bg-white rounded-lg shadow-lg border border-gray-200 p-3 max-w-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-600">
              {latestMessage.sender}
            </span>
            <span className="text-xs text-gray-400">
              {formatTime(latestMessage.timestamp)}
            </span>
          </div>
          <p className="text-sm text-gray-800 line-clamp-2">
            {latestMessage.content}
          </p>
          {unreadCount > 1 && (
            <div className="mt-2 text-xs text-blue-600 font-medium">
              +{unreadCount - 1} more message{unreadCount - 1 !== 1 ? 's' : ''}
            </div>
          )}
        </div>
      )}

      {/* Scroll Button */}
      <ScrollToBottomButton
        onClick={onScrollToBottom}
        unreadCount={unreadCount}
        showUnreadIndicator={true}
      />
    </div>
  );
};

// Compact scroll indicator for mobile
interface CompactScrollIndicatorProps {
  isAtBottom: boolean;
  onScrollToBottom: () => void;
  unreadCount?: number;
  className?: string;
}

export const CompactScrollIndicator: React.FC<CompactScrollIndicatorProps> = ({
  isAtBottom,
  onScrollToBottom,
  unreadCount = 0,
  className
}) => {
  if (isAtBottom) return null;

  return (
    <button
      onClick={onScrollToBottom}
      className={cn(
        'fixed bottom-16 right-4 p-2 bg-gray-800 text-white rounded-full shadow-lg',
        'hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2',
        'transition-all duration-200 z-10',
        className
      )}
      title={unreadCount > 0 ? `${unreadCount} unread messages` : 'Scroll to bottom'}
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
      </svg>
      
      {unreadCount > 0 && (
        <div className="absolute -top-1 -right-1 min-w-[16px] h-4 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1">
          {unreadCount > 9 ? '9+' : unreadCount}
        </div>
      )}
    </button>
  );
};
