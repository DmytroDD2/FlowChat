import React, { useState, useRef, useCallback } from 'react';
import { cn } from '../../utils/cn';
import type { FileUploadConfig } from '../../types/file';

interface AttachmentButtonProps {
  onFilesSelected: (files: FileList) => void;
  config?: Partial<FileUploadConfig>;
  disabled?: boolean;
  multiple?: boolean;
  className?: string;
  title?: string;
  variant?: 'default' | 'minimal' | 'icon-only';
  size?: 'sm' | 'md' | 'lg';
}

const DEFAULT_CONFIG: FileUploadConfig = {
  maxFileSize: 10 * 1024 * 1024, // 10MB
  allowedTypes: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
    'application/x-rar-compressed',
    'application/x-7z-compressed'
  ],
  allowedExtensions: [
    '.jpg', '.jpeg', '.png', '.gif', '.webp',
    '.mp4', '.webm', '.mov', '.avi',
    '.mp3', '.wav', '.ogg', '.m4a',
    '.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.zip', '.rar', '.7z'
  ],
  maxFiles: 5,
  chunkSize: 1024 * 1024, // 1MB chunks
  enableCompression: true,
  enableEncryption: false,
  virusScanning: true,
  thumbnailGeneration: true,
  previewGeneration: true
};

export const AttachmentButton: React.FC<AttachmentButtonProps> = ({
  onFilesSelected,
  config = {},
  disabled = false,
  multiple = true,
  className,
  title = "Attach file",
  variant = 'default',
  size = 'md'
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const uploadConfig = { ...DEFAULT_CONFIG, ...config };

  const handleClick = useCallback(() => {
    if (!disabled) {
      fileInputRef.current?.click();
    }
  }, [disabled]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFilesSelected(files);
    }
    // Reset input value to allow selecting the same file again
    e.target.value = '';
  }, [onFilesSelected]);

  const handleMouseEnter = useCallback(() => {
    if (!disabled) {
      setIsHovered(true);
    }
  }, [disabled]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'p-1.5 text-sm';
      case 'lg':
        return 'p-3 text-lg';
      default:
        return 'p-2 text-base';
    }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'minimal':
        return cn(
          'text-gray-500 hover:text-gray-700 hover:bg-gray-100',
          isHovered && 'bg-gray-100'
        );
      case 'icon-only':
        return cn(
          'text-gray-500 hover:text-gray-700 hover:bg-gray-100',
          isHovered && 'bg-gray-100'
        );
      default:
        return cn(
          'bg-blue-500 text-white hover:bg-blue-600',
          disabled && 'opacity-50 cursor-not-allowed'
        );
    }
  };

  const getIconSize = () => {
    switch (size) {
      case 'sm':
        return 'w-4 h-4';
      case 'lg':
        return 'w-6 h-6';
      default:
        return 'w-5 h-5';
    }
  };

  const renderContent = () => {
    const icon = (
      <svg className={getIconSize()} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
      </svg>
    );

    if (variant === 'icon-only') {
      return icon;
    }

    return (
      <>
        {icon}
        {variant === 'default' && (
          <span className="ml-2 hidden sm:inline">
            {multiple ? 'Attach Files' : 'Attach File'}
          </span>
        )}
      </>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        disabled={disabled}
        title={title}
        className={cn(
          'flex items-center justify-center rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
          getSizeClasses(),
          getVariantClasses(),
          className
        )}
      >
        {renderContent()}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept={uploadConfig.allowedTypes.join(',')}
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled}
      />
    </>
  );
};
