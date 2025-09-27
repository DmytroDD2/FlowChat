import React, { useState, useRef, useCallback, useMemo } from 'react';
import { cn } from '../../utils/cn';
import { useToast } from '../common/Toast';
import type { FileUploadConfig, FileValidationResult, FilePreviewData } from '../../types/file';
import { FilePreview } from './FilePreview';
import { AttachmentButton } from './AttachmentButton';

interface FileUploadProps {
  onFilesSelected: (files: FilePreviewData[]) => void;
  onFilesRemoved: (fileIds: string[]) => void;
  config?: Partial<FileUploadConfig>;
  disabled?: boolean;
  multiple?: boolean;
  className?: string;
  children?: React.ReactNode;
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

export const FileUpload: React.FC<FileUploadProps> = ({
  onFilesSelected,
  onFilesRemoved,
  config = {},
  disabled = false,
  multiple = true,
  className,
  children
}) => {
  const { warning, error: showError } = useToast();
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<FilePreviewData[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const uploadConfig = useMemo(() => ({ ...DEFAULT_CONFIG, ...config }), [config]);

  const validateFile = useCallback((file: File): FileValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check file size
    if (file.size > uploadConfig.maxFileSize) {
      errors.push(`File size exceeds maximum allowed size of ${(uploadConfig.maxFileSize / 1024 / 1024).toFixed(1)}MB`);
    }

    // Check file type
    if (!uploadConfig.allowedTypes.includes(file.type)) {
      errors.push(`File type ${file.type} is not allowed`);
    }

    // Check file extension
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!uploadConfig.allowedExtensions.includes(extension)) {
      errors.push(`File extension ${extension} is not allowed`);
    }

    // Check file name length
    if (file.name.length > 255) {
      errors.push('File name is too long (maximum 255 characters)');
    }

    // Check for suspicious file names
    if (file.name.includes('..') || file.name.includes('/') || file.name.includes('\\')) {
      errors.push('File name contains invalid characters');
    }

    // Warnings for large files
    if (file.size > 5 * 1024 * 1024) { // 5MB
      warnings.push('Large file detected. Upload may take longer.');
    }

    // Warnings for potentially dangerous file types
    const dangerousExtensions = ['.exe', '.bat', '.cmd', '.scr', '.pif', '.com'];
    if (dangerousExtensions.some(ext => file.name.toLowerCase().endsWith(ext))) {
      warnings.push('This file type may be potentially dangerous');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }, [uploadConfig]);

  const createFilePreview = useCallback(async (file: File): Promise<FilePreviewData> => {
    const validation = validateFile(file);
    const fileId = `${file.name}-${file.size}-${file.lastModified}`;
    
    let previewUrl = '';
    let thumbnailUrl = '';

    // Generate preview URL based on file type
    if (file.type.startsWith('image/')) {
      previewUrl = URL.createObjectURL(file);
      
      // Generate thumbnail for images
      if (uploadConfig.thumbnailGeneration) {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const img = new Image();
          
          await new Promise((resolve, reject) => {
            img.onload = () => {
              const maxSize = 150;
              let { width, height } = img;
              
              if (width > height) {
                if (width > maxSize) {
                  height = (height * maxSize) / width;
                  width = maxSize;
                }
              } else {
                if (height > maxSize) {
                  width = (width * maxSize) / height;
                  height = maxSize;
                }
              }
              
              canvas.width = width;
              canvas.height = height;
              ctx?.drawImage(img, 0, 0, width, height);
              thumbnailUrl = canvas.toDataURL('image/jpeg', 0.8);
              resolve(undefined);
            };
            img.onerror = reject;
            img.src = previewUrl;
          });
        } catch (error) {
          console.warn('Failed to generate thumbnail:', error);
        }
      }
    } else if (file.type.startsWith('video/')) {
      previewUrl = URL.createObjectURL(file);
      
      // Generate video thumbnail
      if (uploadConfig.thumbnailGeneration) {
        try {
          const video = document.createElement('video');
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          await new Promise((resolve, reject) => {
            video.onloadedmetadata = () => {
              video.currentTime = Math.min(1, video.duration / 4); // Seek to 25% of video
            };
            video.onseeked = () => {
              canvas.width = 150;
              canvas.height = (150 * video.videoHeight) / video.videoWidth;
              ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
              thumbnailUrl = canvas.toDataURL('image/jpeg', 0.8);
              resolve(undefined);
            };
            video.onerror = reject;
            video.src = previewUrl;
            video.load();
          });
        } catch (error) {
          console.warn('Failed to generate video thumbnail:', error);
        }
      }
    } else {
      // For other file types, create a generic preview
      previewUrl = `data:${file.type};base64,${btoa('File preview not available')}`;
    }

    return {
      file,
      previewUrl,
      thumbnailUrl,
      metadata: {
        id: fileId,
        name: file.name,
        size: file.size,
        type: file.type,
        mimeType: file.type,
        lastModified: file.lastModified
      },
      isValid: validation.isValid,
      validationErrors: validation.errors
    };
  }, [validateFile, uploadConfig]);

  const handleFilesSelected = useCallback(async (files: FileList) => {
    if (disabled || isUploading) return;

    const fileArray = Array.from(files);
    
    // Check if adding these files would exceed the maximum
    if (selectedFiles.length + fileArray.length > uploadConfig.maxFiles) {
      warning('Too Many Files', `Maximum ${uploadConfig.maxFiles} files allowed`);
      return;
    }

    setIsUploading(true);

    try {
      const filePreviews: FilePreviewData[] = [];
      
      for (const file of fileArray) {
        const preview = await createFilePreview(file);
        filePreviews.push(preview);
      }

      const validFiles = filePreviews.filter(fp => fp.isValid);
      const invalidFiles = filePreviews.filter(fp => !fp.isValid);

      if (invalidFiles.length > 0) {
        const errorMessages = invalidFiles
          .map(fp => `${fp.file.name}: ${fp.validationErrors.join(', ')}`)
          .join('\n');
        warning('Files Rejected', `Some files were rejected:\n${errorMessages}`);
      }

      if (validFiles.length > 0) {
        const newSelectedFiles = [...selectedFiles, ...validFiles];
        setSelectedFiles(newSelectedFiles);
        onFilesSelected(validFiles);
      }
    } catch (error) {
      console.error('Error processing files:', error);
      showError('Upload Error', 'Error processing files. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }, [disabled, isUploading, selectedFiles.length, uploadConfig.maxFiles, createFilePreview, onFilesSelected]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragOver(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (disabled || isUploading) return;

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFilesSelected(files);
    }
  }, [disabled, isUploading, handleFilesSelected]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFilesSelected(files);
    }
    // Reset input value to allow selecting the same file again
    e.target.value = '';
  }, [handleFilesSelected]);

  const handleRemoveFile = useCallback((fileId: string) => {
    const fileToRemove = selectedFiles.find(f => f.metadata.id === fileId);
    if (fileToRemove) {
      // Clean up object URLs
      URL.revokeObjectURL(fileToRemove.previewUrl);
      if (fileToRemove.thumbnailUrl) {
        URL.revokeObjectURL(fileToRemove.thumbnailUrl);
      }
    }

    const newSelectedFiles = selectedFiles.filter(f => f.metadata.id !== fileId);
    setSelectedFiles(newSelectedFiles);
    onFilesRemoved([fileId]);
  }, [selectedFiles, onFilesRemoved]);

  const handleClearAll = useCallback(() => {
    // Clean up all object URLs
    selectedFiles.forEach(filePreview => {
      URL.revokeObjectURL(filePreview.previewUrl);
      if (filePreview.thumbnailUrl) {
        URL.revokeObjectURL(filePreview.thumbnailUrl);
      }
    });

    const fileIds = selectedFiles.map(f => f.metadata.id);
    setSelectedFiles([]);
    onFilesRemoved(fileIds);
  }, [selectedFiles, onFilesRemoved]);

  const handleClick = useCallback(() => {
    if (!disabled && !isUploading) {
      fileInputRef.current?.click();
    }
  }, [disabled, isUploading]);

  return (
    <div className={cn('w-full', className)}>
      {/* Drop Zone */}
      <div
        className={cn(
          'border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer',
          isDragOver
            ? 'border-blue-500 bg-blue-50'
            : 'border-gray-300 hover:border-gray-400',
          disabled && 'opacity-50 cursor-not-allowed',
          isUploading && 'opacity-50 cursor-not-allowed'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        {children || (
          <div className="space-y-2">
            <div className="flex justify-center">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div className="text-sm text-gray-600">
              <p className="font-medium">Drop files here or click to browse</p>
              <p className="text-xs text-gray-500 mt-1">
                Maximum {uploadConfig.maxFiles} files, up to {(uploadConfig.maxFileSize / 1024 / 1024).toFixed(1)}MB each
              </p>
            </div>
          </div>
        )}
      </div>

      {/* File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept={uploadConfig.allowedTypes.join(',')}
        onChange={handleFileInputChange}
        className="hidden"
        disabled={disabled || isUploading}
      />

      {/* Selected Files Preview */}
      {selectedFiles.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-gray-700">
              Selected Files ({selectedFiles.length})
            </h4>
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs text-red-600 hover:text-red-800 font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="space-y-2">
            {selectedFiles.map((filePreview) => (
              <FilePreview
                key={filePreview.metadata.id}
                filePreview={filePreview}
                onRemove={() => handleRemoveFile(filePreview.metadata.id)}
                showRemove={!disabled && !isUploading}
              />
            ))}
          </div>
        </div>
      )}

      {/* Upload Progress */}
      {isUploading && (
        <div className="mt-4">
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
            <span className="text-sm text-gray-600">Processing files...</span>
          </div>
        </div>
      )}
    </div>
  );
};
