import React, { useState, useRef, useCallback } from 'react';
import { cn } from '../../utils/cn';
import type { FilePreviewData } from '../../types/file';
import { FileUpload } from '../files/FileUpload';

interface MessageInputProps {
  onSendMessage?: (content: string, type?: 'text' | 'image' | 'file' | 'video' | 'audio', attachments?: FilePreviewData[]) => void;
  onTyping?: (isTyping: boolean) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  chatId?: string;
  receiverId?: number;
  isLoading?: boolean;
  error?: string | null;
  onClearError?: () => void;
}

export const MessageInput: React.FC<MessageInputProps> = ({
  onSendMessage,
  onTyping,
  placeholder = "Type a message...",
  disabled = false,
  className,
  chatId,
  receiverId,
  isLoading = false,
  error,
  onClearError
}) => {
  const [message, setMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<FilePreviewData[]>([]);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setMessage(value);

    // Handle typing indicator
    if (onTyping) {
      if (value.trim() && !isTyping) {
        setIsTyping(true);
        onTyping(true);
      }

      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Set new timeout to stop typing indicator
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        onTyping(false);
      }, 1000);
    }
  }, [onTyping, isTyping]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [message]);

  const handleSendMessage = useCallback(() => {
    const trimmedMessage = message.trim();
    const hasFiles = selectedFiles.length > 0;
    
    console.log('📤 MessageInput.handleSendMessage called:', { 
      trimmedMessage: trimmedMessage.substring(0, 50), 
      hasFiles, 
      filesCount: selectedFiles.length,
      files: selectedFiles.map(f => f.file?.name || 'unknown')
    });
    
    if ((trimmedMessage || hasFiles) && !disabled && !isLoading) {
      // Clear any existing error
      if (error && onClearError) {
        onClearError();
      }
      
      // Determine message type based on content and files
      let messageType: 'text' | 'image' | 'file' = 'text';
      if (hasFiles) {
        const hasImages = selectedFiles.some(f => f.file.type.startsWith('image/'));
        messageType = hasImages ? 'image' : 'file';
      }
      
      onSendMessage?.(trimmedMessage, messageType, selectedFiles);
      setMessage('');
      setSelectedFiles([]);
      setShowFileUpload(false);
      
      // Clear typing indicator
      if (onTyping && isTyping) {
        setIsTyping(false);
        onTyping(false);
      }
      
      // Clear timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  }, [message, selectedFiles, disabled, isLoading, error, onClearError, onSendMessage, onTyping, isTyping]);

  const handleFilesSelected = useCallback((files: FilePreviewData[]) => {
    console.log('📁 handleFilesSelected called with:', files.length, 'files');
    console.log('📁 Files:', files.map(f => f.metadata.name));
    setSelectedFiles(prev => {
      const newFiles = [...prev, ...files];
      console.log('📁 Total files now:', newFiles.length);
      return newFiles;
    });
  }, []);

  const handleFilesRemoved = useCallback((fileIds: string[]) => {
    setSelectedFiles(prev => prev.filter(f => f.metadata.id && !fileIds.includes(f.metadata.id)));
  }, []);


  const handleEmojiSelect = useCallback((emoji: string) => {
    setMessage(prev => prev + emoji);
    setShowEmojiPicker(false);
    textareaRef.current?.focus();
  }, []);

  const emojis = [
    '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣',
    '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰',
    '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜',
    '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏',
    '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣',
    '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠',
    '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨',
    '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥',
    '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧',
    '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐',
    '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑',
    '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻',
    '💀', '☠️', '👽', '👾', '🤖', '🎃', '😺', '😸',
    '😹', '😻', '😼', '😽', '🙀', '😿', '😾'
  ];

  return (
    <div className={cn('flex flex-col space-y-2', className)}>
      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span className="text-sm text-red-700">{error}</span>
            </div>
            {onClearError && (
              <button
                type="button"
                onClick={onClearError}
                className="text-red-400 hover:text-red-600"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      {/* File Upload Interface */}
      {showFileUpload && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-gray-700">Attach Files</h4>
            <button
              type="button"
              onClick={() => setShowFileUpload(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
          <FileUpload
            onFilesSelected={handleFilesSelected}
            onFilesRemoved={handleFilesRemoved}
            disabled={disabled}
            multiple={true}
          />
        </div>
      )}

      {/* Emoji Picker */}
      {showEmojiPicker && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-4 max-h-48 overflow-y-auto">
          <div className="grid grid-cols-8 gap-2">
            {emojis.map((emoji, index) => (
              <button
                key={index}
                onClick={() => handleEmojiSelect(emoji)}
                className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded transition-colors"
                type="button"
              >
                <span className="text-lg">{emoji}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Files Preview */}
      {selectedFiles.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-2">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-gray-700">
              Selected Files ({selectedFiles.length})
            </h4>
            <button
              type="button"
              onClick={() => setSelectedFiles([])}
              className="text-gray-400 hover:text-gray-600 text-sm"
            >
              Clear all
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedFiles.map((fileData, index) => (
              <div key={`${fileData.metadata.id}-${index}`} className="flex items-center bg-white border border-gray-200 rounded-lg p-2">
                <div className="flex items-center space-x-2">
                  <span className="text-sm">
                    {fileData.file.type.startsWith('image/') ? '🖼️' : 
                     fileData.file.type.startsWith('video/') ? '🎥' :
                     fileData.file.type.startsWith('audio/') ? '🎵' : '📄'}
                  </span>
                  <span className="text-sm text-gray-700 truncate max-w-32">
                    {fileData.metadata.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => fileData.metadata.id && handleFilesRemoved([fileData.metadata.id])}
                    className="text-gray-400 hover:text-red-500 ml-1"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Message Input */}
      <div className="flex items-center space-x-2 p-3 bg-white border border-gray-200 rounded-lg shadow-sm">
        {/* File Upload Button */}
        <button
          type="button"
          onClick={() => {
            const input = document.createElement('input');
            input.type = 'file';
            input.multiple = true;
            input.accept = 'image/*,video/*,audio/*,.pdf,.doc,.docx,.txt';
            input.onchange = (e) => {
              const files = (e.target as HTMLInputElement).files;
              if (files && files.length > 0) {
                console.log('📁 Files selected:', files.length);
                const fileArray = Array.from(files);
                handleFilesSelected(fileArray.map(file => ({
                  file,
                  previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
                  thumbnailUrl: '',
                  metadata: {
                    id: `${file.name}-${file.size}-${file.lastModified}`,
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    mimeType: file.type,
                    lastModified: file.lastModified
                  },
                  isValid: true,
                  validationErrors: []
                })));
              }
            };
            input.click();
          }}
          disabled={disabled}
          className="flex-shrink-0 p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="Attach file"
        >
          📎
        </button>

        {/* Emoji Button
        <button
          type="button"
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          disabled={disabled}
          className="flex-shrink-0 p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="Add emoji"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 100-2 1 1 0 000 2zm7-1a1 1 0 11-2 0 1 1 0 012 0zm-.464 5.535a1 1 0 10-1.415-1.414 3 3 0 01-4.242 0 1 1 0 00-1.415 1.414 5 5 0 007.072 0z" clipRule="evenodd" />
          </svg>
        </button> */}

        {/* Text Input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ minHeight: '44px', maxHeight: '120px' }}
          />
        </div>

        {/* Send Button */}
        <button
          type="button"
          onClick={handleSendMessage}
          disabled={disabled || isLoading || (!message.trim() && selectedFiles.length === 0)}
          className="flex-shrink-0 p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          title={isLoading ? "Sending..." : "Send message"}
        >
          {isLoading ? (
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          )}
        </button>
      </div>

    </div>
  );
};


