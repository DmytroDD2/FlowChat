import React, { useState } from 'react';
import { cn } from '../../utils/cn';

interface MessageActionsProps {
  messageId: string;
  isOwnMessage: boolean;
  onEdit?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
  onReply?: (messageId: string) => void;
  onCopy?: (messageId: string, content: string) => void;
  isSelected?: boolean;
  onSelect?: (messageId: string, selected: boolean) => void;
  showSelection?: boolean;
  className?: string;
}

export const MessageActions: React.FC<MessageActionsProps> = ({
  messageId,
  isOwnMessage,
  onEdit,
  onDelete,
  onReply,
  onCopy,
  isSelected = false,
  onSelect,
  showSelection = false,
  className
}) => {
  const [showActions, setShowActions] = useState(false);

  // Debug: Log MessageActions props
  console.log('🔧 MessageActions - Props:', {
    messageId,
    isOwnMessage,
    hasOnEdit: !!onEdit,
    hasOnDelete: !!onDelete,
    showActions
  });

  const handleEdit = () => {
    console.log('🔧 MessageActions: Edit button clicked for message:', messageId);
    onEdit?.(messageId);
    setShowActions(false);
  };

  const handleToggleActions = () => {
    console.log('🔧 MessageActions: Toggle actions clicked, current state:', showActions);
    setShowActions(!showActions);
  };

  const handleDelete = () => {
    onDelete?.(messageId);
    setShowActions(false);
  };

  const handleReply = () => {
    onReply?.(messageId);
    setShowActions(false);
  };

  const handleCopy = (content: string) => {
    onCopy?.(messageId, content);
    setShowActions(false);
  };


  const handleSelect = () => {
    onSelect?.(messageId, !isSelected);
  };

  const actions = [
    {
      id: 'reply',
      label: 'Reply',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
        </svg>
      ),
      onClick: handleReply,
      show: true
    },
    {
      id: 'copy',
      label: 'Copy',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
      onClick: () => handleCopy(''), // Content will be passed from parent
      show: true
    },
    {
      id: 'edit',
      label: 'Edit',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
      onClick: handleEdit,
      show: isOwnMessage && onEdit !== undefined
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
      onClick: handleDelete,
      show: isOwnMessage && onDelete !== undefined
    }
  ].filter(action => action.show);

  return (
    <div className={cn('relative', className)}>
      {/* Selection Checkbox */}
      {showSelection && (
        <button
          onClick={handleSelect}
          className={cn(
            'absolute -left-8 top-1/2 transform -translate-y-1/2 w-4 h-4 border-2 rounded transition-colors',
            isSelected
              ? 'bg-blue-500 border-blue-500 text-white'
              : 'border-gray-300 hover:border-blue-400'
          )}
          title={isSelected ? 'Deselect message' : 'Select message'}
        >
          {isSelected && (
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          )}
        </button>
      )}

      {/* Actions Menu Button */}
      <button
        onClick={handleToggleActions}
        className={cn(
          'p-1 rounded-full transition-colors opacity-0 group-hover:opacity-100',
          'hover:bg-black hover:bg-opacity-10 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-blue-500'
        )}
        title="Message actions"
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
        </svg>
      </button>

      {/* Actions Dropdown */}
      {showActions && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setShowActions(false)}
          />
          
          {/* Actions Menu */}
          <div className="absolute right-0 top-8 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[160px]">
            {actions.map((action) => (
              <button
                key={action.id}
                onClick={action.onClick}
                className={cn(
                  'w-full flex items-center space-x-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors',
                  action.id === 'delete' && 'text-red-600 hover:bg-red-50'
                )}
              >
                {action.icon}
                <span>{action.label}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
