import React, { useState } from 'react';
import { cn } from '../../utils/cn';
import { formatMessageTime } from '../../utils/date';
import type { Message } from '../../types/message';
import type { User } from '../../types/user';
import { MessageActions } from './MessageActions';
import { MessageEditor } from './MessageEditor';
import { DeleteMessageConfirmation } from './MessageConfirmation';
import { MessageStatusWithTooltip } from './MessageStatus';
import { CompactDeliveryReceipt } from './DeliveryReceipt';
import { DocumentViewer } from '../files/DocumentViewer';
import { FileDownload } from '../files/FileDownload';
import { MessageFile } from './MessageFile';

interface MessageBubbleProps {
  message: Message;
  currentUser: User;
  isSelected?: boolean;
  showSelection?: boolean;
  onEdit?: (messageId: string, newContent: string, fileData?: {
    file_url?: string;
    file_name?: string;
    file_size?: number;
    mime_type?: string;
    remove_files?: boolean;
  }) => void;
  onDelete?: (messageId: string) => void;
  onReply?: (messageId: string) => void;
  onCopy?: (messageId: string, content: string) => void;
  onSelect?: (messageId: string, selected: boolean) => void;
  className?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({
  message,
  currentUser,
  isSelected = false,
  showSelection = false,
  onEdit,
  onDelete,
  onReply,
  onCopy,
  onSelect,
  className
}) => {
  
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [editingContent, setEditingContent] = useState(message.content);
  const [isEditingMessage, setIsEditingMessage] = useState(false);
  
  const isOwnMessage = message.senderId === currentUser.id;
  
  const isTextMessage = message.type === 'text';
  const isImageMessage = message.type === 'image';
  const isFileMessage = message.type === 'file';
  const isVideoMessage = message.type === 'video';
  const isAudioMessage = message.type === 'audio';

  const handleEdit = () => {
    if (isOwnMessage) {
      setEditingContent(message.content);
      setIsEditingMessage(true);
    }
  };

  const handleSaveEdit = async (messageId: string, newContent: string, fileData?: {
    file_url?: string;
    file_name?: string;
    file_size?: number;
    mime_type?: string;
    remove_files?: boolean;
  }) => {
    if (onEdit) {
      // Pass both content and file data to the parent component
      await onEdit(messageId, newContent, fileData);
      setIsEditingMessage(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingContent(message.content);
    setIsEditingMessage(false);
  };

  const handleDelete = () => {
    setShowDeleteConfirmation(true);
  };

  const handleConfirmDelete = () => {
    if (onDelete && isOwnMessage) {
      onDelete(message.id);
    }
    setShowDeleteConfirmation(false);
  };

  const handleReply = () => {
    if (onReply) {
      onReply(message.id);
    }
  };

  const handleCopy = () => {
    if (onCopy) {
      onCopy(message.id, message.content);
    }
  };


  return (
    <>
      <div
        className={cn(
          'flex w-full mb-2 group',
          isOwnMessage ? 'justify-end' : 'justify-start',
          isSelected && 'bg-blue-50 rounded-lg p-2',
          className
        )}
      >
        <div
          className={cn(
            'max-w-xs lg:max-w-md px-4 py-2 rounded-2xl shadow-sm relative',
            isOwnMessage
              ? 'bg-blue-50 text-blue-900 border border-blue-200 rounded-br-md'
              : 'bg-gray-100 text-gray-900 rounded-bl-md',
            isEditingMessage && 'ring-2 ring-blue-300'
          )}
        >
        {/* Message Content */}
        <div className="break-words">
          {isEditingMessage ? (
            <MessageEditor
              messageId={message.id}
              initialContent={editingContent}
              initialFileUrl={message.fileUrl}
              initialFileName={message.fileName}
              initialFileSize={message.fileSize}
              initialMimeType={message.mimeType}
              onSave={handleSaveEdit}
              onCancel={handleCancelEdit}
              placeholder="Edit message..."
              maxLength={1000}
            />
          ) : (
            <>
              {isTextMessage && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </>
          )}
          
          {isImageMessage && ((message.attachments && message.attachments.length > 0) || message.fileUrl) && (
            <div className="space-y-2">
              {/* Display file from backend fields */}
              {message.fileUrl && (
                <div>
                  {/* MessageFile component for file display */}
                  <MessageFile
                    fileUrl={message.fileUrl || ''}
                    fileName={message.fileName || 'Image'}
                    fileSize={message.fileSize || 0}
                    mimeType={message.mimeType || 'image/jpeg'}
                    messageType={message.type}
                  />
                </div>
              )}
              {/* Display files from attachments array */}
              {message.attachments && message.attachments.map((attachment) => (
                <MessageFile
                  key={attachment.uuid || attachment.id}
                  fileUrl={attachment.file_path || ''}
                  fileName={attachment.file_name || attachment.original_name || 'File'}
                  fileSize={attachment.file_size || 0}
                  mimeType={attachment.mime_type || 'application/octet-stream'}
                  messageType={message.type}
                />
              ))}
              {message.content && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </div>
          )}
          
          {isVideoMessage && ((message.attachments && message.attachments.length > 0) || message.fileUrl) && (
            <div className="space-y-2">
              {/* Display file from backend fields */}
              {message.fileUrl && (
                <MessageFile
                  fileUrl={message.fileUrl}
                  fileName={message.fileName || 'Video'}
                  fileSize={message.fileSize || 0}
                  mimeType={message.mimeType || 'video/mp4'}
                  messageType={message.type}
                />
              )}
              {/* Display files from attachments array */}
              {message.attachments && message.attachments.map((attachment) => (
                <MessageFile
                  key={attachment.uuid || attachment.id}
                  fileUrl={attachment.file_path || ''}
                  fileName={attachment.file_name || attachment.original_name || 'File'}
                  fileSize={attachment.file_size || 0}
                  mimeType={attachment.mime_type || 'application/octet-stream'}
                  messageType={message.type}
                />
              ))}
              {message.content && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </div>
          )}
          
          {isAudioMessage && ((message.attachments && message.attachments.length > 0) || message.fileUrl) && (
            <div className="space-y-2">
              {/* Display file from backend fields */}
              {message.fileUrl && (
                <MessageFile
                  fileUrl={message.fileUrl}
                  fileName={message.fileName || 'Audio'}
                  fileSize={message.fileSize || 0}
                  mimeType={message.mimeType || 'audio/mpeg'}
                  messageType={message.type}
                />
              )}
              {/* Display files from attachments array */}
              {message.attachments && message.attachments.map((attachment) => (
                <MessageFile
                  key={attachment.uuid || attachment.id}
                  fileUrl={attachment.file_path || ''}
                  fileName={attachment.file_name || attachment.original_name || 'File'}
                  fileSize={attachment.file_size || 0}
                  mimeType={attachment.mime_type || 'application/octet-stream'}
                  messageType={message.type}
                />
              ))}
              {message.content && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </div>
          )}
          
          {isFileMessage && ((message.attachments && message.attachments.length > 0) || message.fileUrl) && (
            <div className="space-y-2">
              {/* Display file from backend fields */}
              {message.fileUrl && (
                <>
                  {(() => {
                    const isDocument = message.mimeType?.includes('pdf') || 
                                     message.mimeType?.includes('document') || 
                                     message.mimeType?.includes('text');
                    
                    if (isDocument) {
                      return (
                        <DocumentViewer
                          src={message.fileUrl}
                          fileName={message.fileName || 'Document'}
                          fileType={message.mimeType || 'application/octet-stream'}
                          className="max-w-xs"
                          enableDownload={true}
                        />
                      );
                    }
                    
                    return (
                      <div className="flex items-center space-x-2 p-2 bg-white bg-opacity-20 rounded-lg">
                        <div className="flex-shrink-0">
                          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {message.fileName || 'File'}
                          </p>
                          <p className="text-xs opacity-75">
                            {message.fileSize ? `${(message.fileSize / 1024).toFixed(1)} KB` : ''}
                          </p>
                        </div>
                        <FileDownload
                          fileId={message.id}
                          fileName={message.fileName || 'file'}
                          downloadUrl={message.fileUrl}
                          fileSize={message.fileSize}
                          mimeType={message.mimeType}
                          variant="icon"
                        />
                      </div>
                    );
                  })()}
                </>
              )}
              {/* Display files from attachments array - handle all file types */}
              {message.attachments && message.attachments.map((attachment) => {
                const isDocument = attachment.mime_type?.includes('pdf') || 
                                 attachment.mime_type?.includes('document') || 
                                 attachment.mime_type?.includes('text');
                
                if (isDocument) {
                  return (
                    <DocumentViewer
                      key={attachment.uuid || attachment.id}
                      src={attachment.file_path || ''}
                      fileName={attachment.file_name || attachment.original_name || 'Document'}
                      fileType={attachment.mime_type || 'application/octet-stream'}
                      className="max-w-xs"
                      enableDownload={true}
                    />
                  );
                }
                
                // Use MessageFile component for all other file types (images, videos, audio, etc.)
                return (
                  <MessageFile
                    key={attachment.uuid || attachment.id}
                    fileUrl={attachment.file_path || ''}
                    fileName={attachment.file_name || attachment.original_name || 'File'}
                    fileSize={attachment.file_size || 0}
                    mimeType={attachment.mime_type || 'application/octet-stream'}
                    messageType={message.type}
                  />
                );
              })}
              {message.content && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </div>
          )}
        </div>


        {/* Message Metadata */}
        {!isEditingMessage && (
          <div className="flex items-center justify-between mt-1 space-x-2">
            <div className="flex items-center space-x-1">
              <span className="text-xs opacity-75">
                {message.createdAt ? formatMessageTime(message.createdAt) : 'unknown'}
              </span>
              
              {/* Message Status Indicators */}
              {isOwnMessage && (
                <MessageStatusWithTooltip
                  status={message.status}
                  readBy={message.readBy}
                  showTooltip={true}
                />
              )}

              {/* Delivery Receipt */}
              {isOwnMessage && (
                <CompactDeliveryReceipt
                  readBy={message.readBy}
                  deliveredAt={message.status === 'delivered' || message.status === 'read' ? message.updatedAt : undefined}
                />
              )}
            </div>

            {/* Message Actions */}
            <MessageActions
              messageId={message.id}
              isOwnMessage={isOwnMessage}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onReply={handleReply}
              onCopy={handleCopy}
              isSelected={isSelected}
              onSelect={onSelect}
              showSelection={showSelection}
            />
          </div>
        )}
      </div>
    </div>

    {/* Delete Confirmation Modal */}
    <DeleteMessageConfirmation
      isOpen={showDeleteConfirmation}
      onClose={() => setShowDeleteConfirmation(false)}
      onConfirm={handleConfirmDelete}
      messageContent={message.content}
      isLoading={false}
    />
  </>
  );
});


