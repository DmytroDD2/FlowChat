import React, { useState, useEffect, useRef } from 'react';
import { cn } from '../../utils/cn';
import type { Message } from '../../types/message';

interface FilePreviewData {
  file: File;
  metadata: {
    name: string;
    size: number;
    type: string;
  };
  preview?: string;
}

interface MessageEditorProps {
  messageId: string;
  initialContent: string;
  initialFileUrl?: string;
  initialFileName?: string;
  initialFileSize?: number;
  initialMimeType?: string;
  onSave: (messageId: string, newContent: string, fileData?: {
    file_url?: string;
    file_name?: string;
    file_size?: number;
    mime_type?: string;
    remove_files?: boolean;
  }) => void;
  onCancel: (messageId: string) => void;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}

export const MessageEditor: React.FC<MessageEditorProps> = ({
  messageId,
  initialContent,
  initialFileUrl,
  initialFileName,
  initialFileSize,
  initialMimeType,
  onSave,
  onCancel,
  placeholder = "Edit message...",
  maxLength = 1000,
  className
}) => {
  const [content, setContent] = useState(initialContent);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<FilePreviewData[]>([]);
  const [hasExistingFile, setHasExistingFile] = useState(!!initialFileUrl);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);


  // Auto-focus and select text when editor opens
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, []);

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length === 0) return;

    const fileData: FilePreviewData[] = files.map(file => ({
      file,
      metadata: {
        name: file.name,
        size: file.size,
        type: file.type
      },
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
    }));

    setSelectedFiles(fileData);
    setRemoveExistingFile(false); // Clear remove flag when new files are selected
  };

  const handleRemoveFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
  };

  const handleRemoveExistingFile = () => {
    setRemoveExistingFile(true);
    setSelectedFiles([]);
  };

  const handleRestoreExistingFile = () => {
    setRemoveExistingFile(false);
  };

  const handleSave = async () => {
    const trimmedContent = content.trim();
    
    if (trimmedContent === initialContent.trim() && 
        selectedFiles.length === 0 && 
        !removeExistingFile) {
      // No changes made, just cancel
      handleCancel();
      return;
    }

    if (!trimmedContent) {
      // Empty content, don't save
      return;
    }

    if (trimmedContent.length > maxLength) {
      return;
    }

    setIsLoading(true);
    
    try {
      let fileData: any = {};

      if (removeExistingFile) {
        // Remove existing file
        fileData = { remove_files: true };
      } else if (selectedFiles.length > 0) {
        // Upload new file first
        const { MessageService } = await import('../../services/messageService');
        const file = selectedFiles[0].file;
        
        const uploadResult = await MessageService.uploadFile(file);
        
        if (uploadResult.success && uploadResult.file) {
          fileData = {
            file_url: uploadResult.file.file_url,
            file_name: uploadResult.file.file_name,
            file_size: uploadResult.file.file_size,
            mime_type: uploadResult.file.mime_type
          };
        } else {
          throw new Error(uploadResult.error || 'Failed to upload file');
        }
      }

      await onSave(messageId, trimmedContent, fileData);
    } catch (error) {
      console.error('Failed to save message:', error);
      // Keep editor open on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    onCancel(messageId);
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value.length <= maxLength) {
      setContent(value);
    }
  };

  const isContentChanged = content.trim() !== initialContent.trim();
  const isFileChanged = selectedFiles.length > 0 || removeExistingFile;
  const isContentValid = content.trim().length > 0 && content.length <= maxLength;
  const hasChanges = isContentChanged || isFileChanged;

  return (
    <div className={cn('w-full', className)}>
      {/* Edit indicator */}
      <div className="flex items-center space-x-2 mb-2 text-xs text-gray-500">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
        <span>Editing message</span>
      </div>

      {/* Text editor */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={handleContentChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isLoading}
          className={cn(
            'w-full px-3 py-2 border border-blue-300 rounded-lg resize-none',
            'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            'min-h-[60px] max-h-[200px]'
          )}
          rows={Math.min(Math.max(content.split('\n').length, 2), 8)}
        />
        
        {/* Character count */}
        <div className={cn(
          'absolute bottom-2 right-2 text-xs',
          content.length > maxLength * 0.9 ? 'text-orange-500' : 'text-gray-400'
        )}>
          {content.length}/{maxLength}
        </div>
      </div>

      {/* File attachment section */}
      <div className="mt-3 space-y-2">
        {/* Existing file display */}
        {hasExistingFile && !removeExistingFile && (
          <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="text-sm text-gray-700">{initialFileName}</span>
              <span className="text-xs text-gray-500">
                ({Math.round((initialFileSize || 0) / 1024)} KB)
              </span>
            </div>
            <button
              onClick={handleRemoveExistingFile}
              className="text-lg hover:scale-110 transition-transform"
              title="Remove file"
            >
              🗑️
            </button>
          </div>
        )}

        {/* Removed file indicator */}
        {removeExistingFile && (
          <div className="flex items-center justify-between p-2 bg-red-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <span className="text-sm text-red-700">File will be removed</span>
            </div>
            <button
              onClick={handleRestoreExistingFile}
              className="text-lg hover:scale-110 transition-transform"
              title="Restore file"
            >
              ↩️
            </button>
          </div>
        )}

        {/* New file attachments */}
        {selectedFiles.map((fileData, index) => (
          <div key={index} className="flex items-center justify-between p-2 bg-blue-50 rounded-lg">
            <div className="flex items-center space-x-2">
              {fileData.preview ? (
                <img src={fileData.preview} alt="Preview" className="w-8 h-8 object-cover rounded" />
              ) : (
                <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              )}
              <span className="text-sm text-blue-700">{fileData.metadata.name}</span>
              <span className="text-xs text-blue-500">
                ({Math.round(fileData.metadata.size / 1024)} KB)
              </span>
            </div>
            <button
              onClick={() => handleRemoveFile(index)}
              className="text-lg hover:scale-110 transition-transform"
              title="Remove file"
            >
              🗑️
            </button>
          </div>
        ))}

        {/* File upload button */}
        <div className="flex items-center justify-center p-2 border border-dashed border-gray-300 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="flex items-center space-x-2 px-3 py-2 text-sm text-blue-600 hover:text-blue-800 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Add file"
          >
            <span className="text-lg">📎</span>
            <span>Add file</span>
          </button>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center justify-end space-x-2 mt-2">
        <button
          onClick={handleCancel}
          disabled={isLoading}
          className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Cancel
        </button>
        
        <button
          onClick={handleSave}
          disabled={isLoading || !isContentValid || !hasChanges}
          className={cn(
            'px-4 py-1 text-sm font-medium rounded transition-colors',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            isContentValid && hasChanges
              ? 'bg-blue-500 text-white hover:bg-blue-600'
              : 'bg-gray-200 text-gray-400'
          )}
        >
          {isLoading ? (
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
              <span>Saving...</span>
            </div>
          ) : (
            'Save'
          )}
        </button>
      </div>

      {/* Keyboard shortcuts hint */}
      <div className="text-xs text-gray-400 mt-1">
        Press <kbd className="px-1 py-0.5 bg-gray-100 rounded text-xs">Enter</kbd> to save, 
        <kbd className="px-1 py-0.5 bg-gray-100 rounded text-xs ml-1">Esc</kbd> to cancel
      </div>
    </div>
  );
};
