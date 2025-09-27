import { apiClient } from './apiClient';
import type {
  FileMetadata,
  FileUploadRequest,
  FileUploadResponse,
  FileUploadProgress,
  FileDownloadRequest,
  FileValidationResult,
  FileUploadConfig,
  FileSecurityScanResult,
  FileCompressionOptions,
  FileStorageConfig
} from '../types/file';

class FileService {
  private baseUrl = '/api/files';
  private config: FileUploadConfig;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(config?: Partial<FileUploadConfig>) {
    // Initialize canvas for media processing
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    
    this.config = {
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
      previewGeneration: true,
      ...config
    };
  }

  /**
   * Validate a file before upload
   */
  validateFile(file: File): FileValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check file size
    if (file.size > this.config.maxFileSize) {
      errors.push(`File size exceeds maximum allowed size of ${(this.config.maxFileSize / 1024 / 1024).toFixed(1)}MB`);
    }

    // Check file type
    if (!this.config.allowedTypes.includes(file.type)) {
      errors.push(`File type ${file.type} is not allowed`);
    }

    // Check file extension
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!this.config.allowedExtensions.includes(extension)) {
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
  }

  /**
   * Upload a single file
   */
  async uploadFile(request: FileUploadRequest): Promise<FileUploadResponse> {
    const { file, chatId, messageId, metadata, onProgress, onSuccess, onError } = request;

    try {
      // Validate file
      const validation = this.validateFile(file);
      if (!validation.isValid) {
        const error = `File validation failed: ${validation.errors.join(', ')}`;
        onError?.(error);
        return { success: false, error };
      }

      // Create form data
      const formData = new FormData();
      formData.append('file', file);
      formData.append('chatId', chatId);
      if (messageId) {
        formData.append('messageId', messageId);
      }
      if (metadata) {
        formData.append('metadata', JSON.stringify(metadata));
      }

      // Upload with progress tracking
      const response = await apiClient.post(`${this.baseUrl}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            const uploadProgress: FileUploadProgress = {
              fileId: file.name,
              fileName: file.name,
              progress,
              status: 'uploading',
              uploadedBytes: progressEvent.loaded,
              totalBytes: progressEvent.total,
              speed: progressEvent.loaded / (Date.now() - (progressEvent as any).startTime) * 1000,
              estimatedTimeRemaining: progressEvent.total ? 
                (progressEvent.total - progressEvent.loaded) / ((progressEvent.loaded / (Date.now() - (progressEvent as any).startTime)) * 1000) : undefined
            };
            onProgress?.(uploadProgress);
          }
        },
      });

      const result: FileUploadResponse = {
        success: true,
        file: response.data.file,
        uploadId: response.data.uploadId
      };

      onSuccess?.(response.data.file);
      return result;

    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Upload failed';
      onError?.(errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Upload multiple files
   */
  async uploadFiles(requests: FileUploadRequest[]): Promise<FileUploadResponse[]> {
    const results: FileUploadResponse[] = [];
    
    for (const request of requests) {
      const result = await this.uploadFile(request);
      results.push(result);
    }
    
    return results;
  }

  /**
   * Download a file
   */
  async downloadFile(request: FileDownloadRequest): Promise<void> {
    const { fileId, fileName, onProgress, onSuccess, onError } = request;

    try {
      const response = await apiClient.get(`${this.baseUrl}/download/${fileId}`, {
        responseType: 'blob',
        onDownloadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onProgress?.(progress);
          }
        },
      });

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      onSuccess?.();

    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Download failed';
      onError?.(errorMessage);
    }
  }

  /**
   * Get file metadata
   */
  async getFileMetadata(fileId: string): Promise<FileMetadata> {
    const response = await apiClient.get(`${this.baseUrl}/metadata/${fileId}`);
    return response.data;
  }

  /**
   * Delete a file
   */
  async deleteFile(fileId: string): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${fileId}`);
  }

  /**
   * Get file URL for display
   */
  getFileUrl(fileId: string): string {
    return `${apiClient.defaults.baseURL}${this.baseUrl}/${fileId}`;
  }

  /**
   * Get thumbnail URL
   */
  getThumbnailUrl(fileId: string): string {
    return `${apiClient.defaults.baseURL}${this.baseUrl}/${fileId}/thumbnail`;
  }

  /**
   * Scan file for viruses
   */
  async scanFile(fileId: string): Promise<FileSecurityScanResult> {
    const response = await apiClient.post(`${this.baseUrl}/scan/${fileId}`);
    return response.data;
  }

  /**
   * Compress file
   */
  async compressFile(fileId: string, options: FileCompressionOptions): Promise<FileMetadata> {
    const response = await apiClient.post(`${this.baseUrl}/compress/${fileId}`, options);
    return response.data;
  }

  /**
   * Get storage configuration
   */
  async getStorageConfig(): Promise<FileStorageConfig> {
    const response = await apiClient.get(`${this.baseUrl}/config/storage`);
    return response.data;
  }

  /**
   * Get upload configuration
   */
  getUploadConfig(): FileUploadConfig {
    return { ...this.config };
  }

  /**
   * Update upload configuration
   */
  updateUploadConfig(config: Partial<FileUploadConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Generate file preview
   */
  async generatePreview(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      } else if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        video.onloadedmetadata = () => {
          video.currentTime = Math.min(1, video.duration / 4);
        };
        
        video.onseeked = () => {
          canvas.width = 150;
          canvas.height = (150 * video.videoHeight) / video.videoWidth;
          ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        
        video.onerror = reject;
        video.src = URL.createObjectURL(file);
        video.load();
      } else {
        reject(new Error('Preview not supported for this file type'));
      }
    });
  }

  /**
   * Calculate file hash for integrity verification
   */
  async calculateFileHash(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Check if file type is supported
   */
  isFileTypeSupported(mimeType: string): boolean {
    return this.config.allowedTypes.includes(mimeType);
  }

  /**
   * Get file type category
   */
  getFileTypeCategory(mimeType: string): string {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text')) return 'document';
    if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z')) return 'archive';
    return 'other';
  }

  /**
   * Format file size
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // ========== MEDIA PROCESSING METHODS (merged from mediaService) ==========

  /**
   * Generate thumbnail for image
   */
  async generateImageThumbnail(
    file: File,
    maxWidth: number = 150,
    maxHeight: number = 150,
    quality: number = 0.8
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      
      img.onload = () => {
        try {
          let { width, height } = img;
          
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }
          
          this.canvas.width = width;
          this.canvas.height = height;
          this.ctx.drawImage(img, 0, 0, width, height);
          
          const thumbnail = this.canvas.toDataURL('image/jpeg', quality);
          resolve(thumbnail);
        } catch (error) {
          reject(error);
        }
      };
      
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  /**
   * Generate thumbnail for video
   */
  async generateVideoThumbnail(
    file: File,
    maxWidth: number = 150,
    maxHeight: number = 150,
    quality: number = 0.8,
    timeOffset: number = 1
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      
      video.onloadedmetadata = () => {
        video.currentTime = Math.min(timeOffset, video.duration / 4);
      };
      
      video.onseeked = () => {
        try {
          let { videoWidth, videoHeight } = video;
          
          if (videoWidth > videoHeight) {
            if (videoWidth > maxWidth) {
              videoHeight = (videoHeight * maxWidth) / videoWidth;
              videoWidth = maxWidth;
            }
          } else {
            if (videoHeight > maxHeight) {
              videoWidth = (videoWidth * maxHeight) / videoHeight;
              videoHeight = maxHeight;
            }
          }
          
          this.canvas.width = videoWidth;
          this.canvas.height = videoHeight;
          this.ctx.drawImage(video, 0, 0, videoWidth, videoHeight);
          
          const thumbnail = this.canvas.toDataURL('image/jpeg', quality);
          resolve(thumbnail);
        } catch (error) {
          reject(error);
        }
      };
      
      video.onerror = reject;
      video.src = URL.createObjectURL(file);
    });
  }

  /**
   * Compress image file
   */
  async compressImage(
    file: File,
    maxWidth: number = 1920,
    maxHeight: number = 1080,
    quality: number = 0.8
  ): Promise<File> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      
      img.onload = () => {
        try {
          let { width, height } = img;
          
          // Calculate new dimensions maintaining aspect ratio
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }
          
          this.canvas.width = width;
          this.canvas.height = height;
          this.ctx.drawImage(img, 0, 0, width, height);
          
          this.canvas.toBlob((blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now()
              });
              resolve(compressedFile);
            } else {
              reject(new Error('Failed to compress image'));
            }
          }, file.type, quality);
        } catch (error) {
          reject(error);
        }
      };
      
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
}

export const fileService = new FileService();
