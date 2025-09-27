import React from 'react';
import { cn } from '../../utils/cn';
import type { MessageStatus as MessageStatusType } from '../../types/message';

interface MessageStatusProps {
  status: MessageStatusType;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

interface StatusIconProps {
  status: MessageStatusType;
  size: 'sm' | 'md' | 'lg';
}

const StatusIcon: React.FC<StatusIconProps> = ({ status, size }) => {
  const sizeClasses = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  const iconSize = sizeClasses[size];

  switch (status) {
    case 'sending':
      return (
        <div className={cn('animate-spin', iconSize)}>
          <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
      );

    case 'sent':
      return (
        <svg className={cn('text-gray-500', iconSize)} fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      );

    case 'delivered':
      return (
        <svg className={cn('text-gray-600', iconSize)} fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      );

    case 'read':
      return (
        <svg className={cn('text-blue-500', iconSize)} fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      );

    case 'failed':
      return (
        <svg className={cn('text-red-500', iconSize)} fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      );

    default:
      return null;
  }
};

const getStatusText = (status: MessageStatusType): string => {
  switch (status) {
    case 'sending':
      return 'Sending...';
    case 'sent':
      return 'Sent';
    case 'delivered':
      return 'Delivered';
    case 'read':
      return 'Read';
    case 'failed':
      return 'Failed to send';
    default:
      return '';
  }
};

export const MessageStatus: React.FC<MessageStatusProps> = ({
  status,
  showText = false,
  size = 'sm',
  className
}) => {
  return (
    <div className={cn('flex items-center space-x-1', className)}>
      <StatusIcon status={status} size={size} />
      {showText && (
        <span className={cn(
          'text-xs',
          size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base',
          status === 'failed' ? 'text-red-500' : 
          status === 'read' ? 'text-blue-500' : 'text-gray-500'
        )}>
          {getStatusText(status)}
        </span>
      )}
    </div>
  );
};

// Enhanced status component with tooltip
interface MessageStatusWithTooltipProps extends MessageStatusProps {
  showTooltip?: boolean;
  readBy?: Array<{
    user: {
      id: string;
      username: string;
      avatar?: string;
    };
    readAt: string;
  }>;
}

export const MessageStatusWithTooltip: React.FC<MessageStatusWithTooltipProps> = ({
  status,
  showText = false,
  size = 'sm',
  showTooltip = true,
  readBy = [],
  className
}) => {
  const [showTooltipState, setShowTooltipState] = React.useState(false);

  const getTooltipContent = () => {
    switch (status) {
      case 'sending':
        return 'Message is being sent...';
      case 'sent':
        return 'Message sent successfully';
      case 'delivered':
        return 'Message delivered to recipient';
      case 'read':
        if (readBy.length > 0) {
          return (
            <div>
              <p className="font-medium mb-1">Read by:</p>
              <div className="space-y-1">
                {readBy.map((readReceipt) => (
                  <div key={readReceipt.user.id} className="flex items-center space-x-2">
                    {readReceipt.user.avatar ? (
                      <img
                        src={readReceipt.user.avatar}
                        alt={readReceipt.user.username}
                        className="w-4 h-4 rounded-full"
                      />
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 rounded-full flex items-center justify-center">
                        <span className="text-xs font-medium text-gray-600">
                          {readReceipt.user.username.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <span className="text-xs">{readReceipt.user.username}</span>
                    <span className="text-xs text-gray-400">
                      {new Date(readReceipt.readAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        return 'Message has been read';
      case 'failed':
        return 'Failed to send message. Click to retry.';
      default:
        return '';
    }
  };

  return (
    <div className="relative">
      <div
        onMouseEnter={() => showTooltip && setShowTooltipState(true)}
        onMouseLeave={() => showTooltip && setShowTooltipState(false)}
      >
        <MessageStatus
          status={status}
          showText={showText}
          size={size}
          className={className}
        />
      </div>

      {/* Tooltip */}
      {showTooltip && showTooltipState && getTooltipContent() && (
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 z-50">
          <div className="bg-gray-900 text-white text-xs rounded-lg py-2 px-3 shadow-lg max-w-xs">
            {typeof getTooltipContent() === 'string' ? (
              <span>{getTooltipContent()}</span>
            ) : (
              getTooltipContent()
            )}
            {/* Tooltip arrow */}
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
          </div>
        </div>
      )}
    </div>
  );
};

// Status indicator for message list
interface MessageStatusIndicatorProps {
  status: MessageStatusType;
  timestamp: string;
  showTimestamp?: boolean;
  className?: string;
}

export const MessageStatusIndicator: React.FC<MessageStatusIndicatorProps> = ({
  status,
  timestamp,
  showTimestamp = true,
  className
}) => {
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'now';
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h`;
    return date.toLocaleDateString();
  };

  return (
    <div className={cn('flex items-center space-x-1', className)}>
      <MessageStatus status={status} size="sm" />
      {showTimestamp && (
        <span className="text-xs text-gray-400">
          {formatTime(timestamp)}
        </span>
      )}
    </div>
  );
};
