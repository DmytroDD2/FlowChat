import React from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { cn } from '../../utils/cn';

interface MessageConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
  className?: string;
}

export const MessageConfirmation: React.FC<MessageConfirmationProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false,
  className
}) => {
  const handleConfirm = () => {
    onConfirm();
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          icon: (
            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          ),
          iconBg: 'bg-red-100',
          confirmButton: 'bg-red-600 hover:bg-red-700 text-white'
        };
      case 'warning':
        return {
          icon: (
            <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          ),
          iconBg: 'bg-yellow-100',
          confirmButton: 'bg-yellow-600 hover:bg-yellow-700 text-white'
        };
      case 'info':
        return {
          icon: (
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
          iconBg: 'bg-blue-100',
          confirmButton: 'bg-blue-600 hover:bg-blue-700 text-white'
        };
      default:
        return {
          icon: (
            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          ),
          iconBg: 'bg-red-100',
          confirmButton: 'bg-red-600 hover:bg-red-700 text-white'
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      className={cn('max-w-md', className)}
    >
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center space-x-3 mb-4">
          <div className={cn('flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center', styles.iconBg)}>
            {styles.icon}
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-medium text-gray-900">
              {title}
            </h3>
          </div>
        </div>

        {/* Message */}
        <div className="mb-6">
          <div className="text-sm text-gray-600 leading-relaxed">
            {message}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-3">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2"
          >
            {cancelText}
          </Button>
          
          <Button
            onClick={handleConfirm}
            disabled={isLoading}
            className={cn('px-4 py-2', styles.confirmButton)}
          >
            {isLoading ? (
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Processing...</span>
              </div>
            ) : (
              confirmText
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

// Specialized delete confirmation component
interface DeleteMessageConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  messageContent?: string;
  isLoading?: boolean;
  isPermanent?: boolean;
}

export const DeleteMessageConfirmation: React.FC<DeleteMessageConfirmationProps> = ({
  isOpen,
  onClose,
  onConfirm,
  messageContent,
  isLoading = false,
  isPermanent = false
}) => {
  const getDeleteMessage = () => {
    if (isPermanent) {
      return 'This message will be permanently deleted and cannot be recovered.';
    }
    return 'This message will be deleted for you. Other participants can still see it.';
  };

  return (
    <MessageConfirmation
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Delete Message"
      message={
        <div>
          <div className="mb-2">{getDeleteMessage()}</div>
          {messageContent && (
            <div className="p-3 bg-gray-100 rounded-lg">
              <div className="text-sm text-gray-600 italic line-clamp-3">
                "{messageContent}"
              </div>
            </div>
          )}
        </div>
      }
      confirmText="Delete"
      cancelText="Cancel"
      variant="danger"
      isLoading={isLoading}
    />
  );
};

// Specialized edit confirmation component
interface EditMessageConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  originalContent: string;
  newContent: string;
  isLoading?: boolean;
}

export const EditMessageConfirmation: React.FC<EditMessageConfirmationProps> = ({
  isOpen,
  onClose,
  onConfirm,
  originalContent,
  newContent,
  isLoading = false
}) => {
  return (
    <MessageConfirmation
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Edit Message"
      message={
        <div>
          <div className="mb-3">Are you sure you want to edit this message?</div>
          <div className="space-y-2">
            <div>
              <div className="text-xs font-medium text-gray-500 mb-1">Original:</div>
              <div className="p-2 bg-gray-100 rounded text-sm text-gray-600 line-clamp-2">
                {originalContent}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-gray-500 mb-1">New:</div>
              <div className="p-2 bg-blue-50 rounded text-sm text-blue-800 line-clamp-2">
                {newContent}
              </div>
            </div>
          </div>
        </div>
      }
      confirmText="Save Changes"
      cancelText="Cancel"
      variant="info"
      isLoading={isLoading}
    />
  );
};
