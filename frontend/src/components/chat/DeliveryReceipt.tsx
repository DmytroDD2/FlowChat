import React from 'react';
import { cn } from '../../utils/cn';
import type { MessageReadReceipt } from '../../types/message';

interface DeliveryReceiptProps {
  readBy: MessageReadReceipt[];
  deliveredAt?: string;
  sentAt?: string;
  showAvatars?: boolean;
  maxAvatars?: number;
  className?: string;
}

interface ReadReceiptProps {
  readReceipt: MessageReadReceipt;
  showAvatar?: boolean;
  className?: string;
}

const ReadReceipt: React.FC<ReadReceiptProps> = ({ 
  readReceipt, 
  showAvatar = true, 
  className 
}) => {
  const formatReadTime = (readAt: string) => {
    const date = new Date(readAt);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'now';
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h`;
    return date.toLocaleDateString();
  };

  return (
    <div className={cn('flex items-center space-x-1', className)}>
      {showAvatar && (
        <div className="relative">
          {readReceipt.user.avatar ? (
            <img
              src={readReceipt.user.avatar}
              alt={readReceipt.user.username}
              className="w-4 h-4 rounded-full border border-white"
              title={`Read by ${readReceipt.user.username} at ${formatReadTime(readReceipt.readAt)}`}
            />
          ) : (
            <div 
              className="w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center border border-white"
              title={`Read by ${readReceipt.user.username} at ${formatReadTime(readReceipt.readAt)}`}
            >
              <span className="text-xs font-medium text-white">
                {readReceipt.user.username.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          {/* Read indicator dot */}
          <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-white"></div>
        </div>
      )}
      {!showAvatar && (
        <span className="text-xs text-gray-500">
          {formatReadTime(readReceipt.readAt)}
        </span>
      )}
    </div>
  );
};

export const DeliveryReceipt: React.FC<DeliveryReceiptProps> = ({
  readBy,
  deliveredAt,
  sentAt,
  showAvatars = true,
  maxAvatars = 3,
  className
}) => {
  const formatDeliveryTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'now';
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h`;
    return date.toLocaleDateString();
  };

  const visibleReadReceipts = readBy?.slice(0, maxAvatars) || [];
  const remainingCount = (readBy?.length || 0) - maxAvatars;

  return (
    <div className={cn('flex items-center space-x-2', className)}>
      {/* Delivery status */}
      {deliveredAt && (
        <div className="flex items-center space-x-1">
          <svg className="w-3 h-3 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          <span className="text-xs text-gray-500">
            Delivered {formatDeliveryTime(deliveredAt)}
          </span>
        </div>
      )}

      {/* Read receipts */}
      {readBy && readBy.length > 0 && (
        <div className="flex items-center space-x-1">
          {showAvatars ? (
            <>
              {visibleReadReceipts.map((readReceipt) => (
                <ReadReceipt
                  key={readReceipt.user.id}
                  readReceipt={readReceipt}
                  showAvatar={true}
                />
              ))}
              {remainingCount > 0 && (
                <div className="flex items-center justify-center w-4 h-4 bg-gray-200 rounded-full border border-white">
                  <span className="text-xs font-medium text-gray-600">
                    +{remainingCount}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center space-x-1">
              <svg className="w-3 h-3 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span className="text-xs text-blue-500">
                Read by {readBy?.length || 0} {(readBy?.length || 0) === 1 ? 'person' : 'people'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Compact delivery receipt for message bubbles
interface CompactDeliveryReceiptProps {
  readBy: MessageReadReceipt[];
  deliveredAt?: string;
  className?: string;
}

export const CompactDeliveryReceipt: React.FC<CompactDeliveryReceiptProps> = ({
  readBy,
  deliveredAt,
  className
}) => {
  const hasReads = readBy && readBy.length > 0;
  const hasDelivery = !!deliveredAt;

  if (!hasReads && !hasDelivery) {
    return null;
  }

  return (
    <div className={cn('flex items-center space-x-1', className)}>
      {/* Delivery indicator */}
      {hasDelivery && (
        <svg className="w-3 h-3 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      )}

      {/* Read indicator */}
      {hasReads && (
        <svg className="w-3 h-3 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      )}
    </div>
  );
};

// Detailed delivery receipt modal
interface DeliveryReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  readBy: MessageReadReceipt[];
  deliveredAt?: string;
  sentAt?: string;
  messageContent?: string;
}

export const DeliveryReceiptModal: React.FC<DeliveryReceiptModalProps> = ({
  isOpen,
  onClose,
  readBy,
  deliveredAt,
  sentAt,
  messageContent
}) => {
  const formatFullTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  return (
    <div className={cn(
      'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50',
      isOpen ? 'block' : 'hidden'
    )}>
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-96 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Message Details</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto max-h-80">
          {/* Message content */}
          {messageContent && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Message</h4>
              <div className="p-3 bg-gray-100 rounded-lg">
                <p className="text-sm text-gray-800">{messageContent}</p>
              </div>
            </div>
          )}

          {/* Timeline */}
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Timeline</h4>
            <div className="space-y-2">
              {sentAt && (
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                  <div>
                    <p className="text-sm font-medium">Sent</p>
                    <p className="text-xs text-gray-500">{formatFullTime(sentAt)}</p>
                  </div>
                </div>
              )}
              
              {deliveredAt && (
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                  <div>
                    <p className="text-sm font-medium">Delivered</p>
                    <p className="text-xs text-gray-500">{formatFullTime(deliveredAt)}</p>
                  </div>
                </div>
              )}

              {readBy?.map((readReceipt, index) => (
                <div key={readReceipt.user.id} className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <div className="flex items-center space-x-2">
                    {readReceipt.user.avatar ? (
                      <img
                        src={readReceipt.user.avatar}
                        alt={readReceipt.user.username}
                        className="w-6 h-6 rounded-full"
                      />
                    ) : (
                      <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                        <span className="text-xs font-medium text-white">
                          {readReceipt.user.username.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-medium">Read by {readReceipt.user.username}</p>
                      <p className="text-xs text-gray-500">{formatFullTime(readReceipt.readAt)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
