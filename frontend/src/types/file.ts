/**
 * File upload status types
 */
export type FileUploadStatus = 'pending' | 'uploading' | 'uploaded' | 'failed' | 'cancelled';

/**
 * File type categories
 */
export type FileTypeCategory = 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';

/**
 * File validation result
 */
export interface FileValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * File upload progress
 */
export interface FileUploadProgress {
  fileId: string;
  fileName: string;
  progress: number; // 0-100
  status: FileUploadStatus;
  error?: string;
  uploadedBytes: number;
  totalBytes: number;
  speed?: number; // bytes per second
  estimatedTimeRemaining?: number; // seconds
}

/**
 * File metadata interface
 */
export interface FileMetadata {
  id: string;
  name: string;
  size: number;
  type: string;
  category: FileTypeCategory;
  mimeType: string;
  lastModified: number;
  width?: number; // for images/videos
  height?: number; // for images/videos
  duration?: number; // for audio/video files
  thumbnailUrl?: string;
  previewUrl?: string;
  downloadUrl: string;
  checksum?: string; // for integrity verification
  isEncrypted?: boolean;
  encryptionKey?: string;
}

/**
 * File upload configuration
 */
export interface FileUploadConfig {
  maxFileSize: number; // in bytes
  allowedTypes: string[]; // MIME types
  allowedExtensions: string[];
  maxFiles: number;
  chunkSize?: number; // for large file uploads
  enableCompression?: boolean;
  enableEncryption?: boolean;
  virusScanning?: boolean;
  thumbnailGeneration?: boolean;
  previewGeneration?: boolean;
}

/**
 * File upload request
 */
export interface FileUploadRequest {
  file: File;
  chatId: string;
  messageId?: string;
  metadata?: Partial<FileMetadata>;
  onProgress?: (progress: FileUploadProgress) => void;
  onSuccess?: (file: FileMetadata) => void;
  onError?: (error: string) => void;
}

/**
 * File upload response
 */
export interface FileUploadResponse {
  success: boolean;
  file?: FileMetadata;
  error?: string;
  uploadId?: string;
}

/**
 * File download request
 */
export interface FileDownloadRequest {
  fileId: string;
  fileName: string;
  downloadUrl: string;
  onProgress?: (progress: number) => void;
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

/**
 * File preview data
 */
export interface FilePreviewData {
  file: File;
  previewUrl: string;
  thumbnailUrl?: string;
  metadata: Partial<FileMetadata>;
  isValid: boolean;
  validationErrors: string[];
}

/**
 * File security scan result
 */
export interface FileSecurityScanResult {
  isSafe: boolean;
  threats: string[];
  scanId: string;
  scannedAt: string;
  scanDuration: number;
}

/**
 * File compression options
 */
export interface FileCompressionOptions {
  quality: number; // 0-100 for images
  maxWidth?: number;
  maxHeight?: number;
  format?: 'jpeg' | 'png' | 'webp';
  enableProgressive?: boolean;
}

/**
 * File encryption options
 */
export interface FileEncryptionOptions {
  algorithm: 'AES-256-GCM' | 'AES-256-CBC';
  keySize: 256;
  enableCompression: boolean;
  password?: string;
}

/**
 * File storage configuration
 */
export interface FileStorageConfig {
  provider: 'local' | 's3' | 'gcs' | 'azure';
  bucket?: string;
  region?: string;
  accessKey?: string;
  secretKey?: string;
  endpoint?: string;
  pathPrefix?: string;
  cdnUrl?: string;
  enableVersioning?: boolean;
  retentionPolicy?: {
    days: number;
    action: 'delete' | 'archive';
  };
}

/**
 * File cleanup policy
 */
export interface FileCleanupPolicy {
  maxAge: number; // days
  maxSize: number; // total storage in bytes
  cleanupInterval: number; // hours
  enableAutoCleanup: boolean;
  preserveImportant: boolean;
}

/**
 * File analytics data
 */
export interface FileAnalytics {
  totalFiles: number;
  totalSize: number;
  filesByType: Record<string, number>;
  filesBySize: {
    small: number; // < 1MB
    medium: number; // 1MB - 10MB
    large: number; // 10MB - 100MB
    xlarge: number; // > 100MB
  };
  uploadStats: {
    totalUploads: number;
    successfulUploads: number;
    failedUploads: number;
    averageUploadTime: number;
  };
  downloadStats: {
    totalDownloads: number;
    uniqueDownloads: number;
    averageDownloadTime: number;
  };
  storageStats: {
    used: number;
    available: number;
    utilization: number;
  };
}
