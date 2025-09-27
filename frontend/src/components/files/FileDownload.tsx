import React, { useState, useCallback } from 'react';
import { cn } from '../../utils/cn';
import type { FileDownloadRequest } from '../../types/file';

interface FileDownloadProps {
  fileId: string;
  fileName: string;
  downloadUrl: string;
  fileSize?: number;
  mimeType?: string;
  onDownload?: (request: FileDownloadRequest) => void;
  onProgress?: (progress: number) => void;
  className?: string;
  variant?: 'button' | 'link' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  showSize?: boolean;
  showIcon?: boolean;
  disabled?: boolean;
}

export const FileDownload: React.FC<FileDownloadProps> = ({
  fileId,
  fileName,
  downloadUrl,
  fileSize,
  mimeType,
  onDownload,
  onProgress,
  className,
  variant = 'button',
  size = 'md',
  showSize = true,
  showIcon = true,
  disabled = false
}) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (mimeType?: string) => {
    if (!mimeType) {
      return (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      );
    }

    if (mimeType.startsWith('image/')) {
      return (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
        </svg>
      );
    }

    if (mimeType.startsWith('video/')) {
      return (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
        </svg>
      );
    }

    if (mimeType.startsWith('audio/')) {
      return (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.793L4.617 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.617l3.766-3.793a1 1 0 011.617.793zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
        </svg>
      );
    }

    if (mimeType.includes('pdf')) {
      return (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
        </svg>
      );
    }

    return (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
      </svg>
    );
  };

  const handleDownload = useCallback(async () => {
    if (disabled || isDownloading) return;

    setIsDownloading(true);
    setDownloadProgress(0);

    try {
      const request: FileDownloadRequest = {
        fileId,
        fileName,
        downloadUrl,
        onProgress: (progress) => {
          setDownloadProgress(progress);
          onProgress?.(progress);
        },
        onSuccess: () => {
          setIsDownloading(false);
          setDownloadProgress(0);
        },
        onError: (error) => {
          console.error('Download failed:', error);
          setIsDownloading(false);
          setDownloadProgress(0);
        }
      };

      if (onDownload) {
        onDownload(request);
      } else {
        // Default download behavior
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = fileName;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        setIsDownloading(false);
        setDownloadProgress(0);
      }
    } catch (error) {
      console.error('Download error:', error);
      setIsDownloading(false);
      setDownloadProgress(0);
    }
  }, [disabled, isDownloading, fileId, fileName, downloadUrl, onDownload, onProgress]);

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'px-2 py-1 text-xs';
      case 'lg':
        return 'px-4 py-2 text-base';
      default:
        return 'px-3 py-1.5 text-sm';
    }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'link':
        return 'text-blue-600 hover:text-blue-800 underline';
      case 'icon':
        return 'p-1 text-gray-500 hover:text-gray-700';
      default:
        return 'bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed';
    }
  };

  const renderContent = () => {
    if (variant === 'icon') {
      return showIcon ? getFileIcon(mimeType) : null;
    }

    return (
      <div className="flex items-center space-x-2">
        {showIcon && getFileIcon(mimeType)}
        <span className="truncate">{fileName}</span>
        {showSize && fileSize && (
          <span className="text-xs opacity-75">
            ({formatFileSize(fileSize)})
          </span>
        )}
        {isDownloading && (
          <div className="flex items-center space-x-1">
            <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current"></div>
            <span className="text-xs">{Math.round(downloadProgress)}%</span>
          </div>
        )}
      </div>
    );
  };

  if (variant === 'icon') {
    return (
      <button
        onClick={handleDownload}
        disabled={disabled || isDownloading}
        className={cn(
          'rounded transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
          getVariantClasses(),
          className
        )}
        title={`Download ${fileName}`}
      >
        {renderContent()}
      </button>
    );
  }

  return (
    <button
      onClick={handleDownload}
      disabled={disabled || isDownloading}
      className={cn(
        'flex items-center justify-center rounded transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
        getSizeClasses(),
        getVariantClasses(),
        className
      )}
    >
      {renderContent()}
    </button>
  );
};
