import { fileService } from '../../../services/fileService';

// Mock the API client
jest.mock('../../../services/apiClient', () => ({
  apiClient: {
    post: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
    defaults: {
      baseURL: 'http://localhost:3000',
    },
  },
}));

describe('FileService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('validateFile', () => {
    it('validates file size', () => {
      const largeFile = new File(['x'.repeat(11 * 1024 * 1024)], 'large.txt', { type: 'text/plain' });
      const result = fileService.validateFile(largeFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('File size exceeds maximum allowed size of 10.0MB');
    });

    it('validates file type', () => {
      const invalidFile = new File(['test'], 'test.exe', { type: 'application/x-msdownload' });
      const result = fileService.validateFile(invalidFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('File type application/x-msdownload is not allowed');
    });

    it('validates file extension', () => {
      const invalidFile = new File(['test'], 'test.exe', { type: 'text/plain' });
      const result = fileService.validateFile(invalidFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('File extension .exe is not allowed');
    });

    it('validates file name length', () => {
      const longName = 'a'.repeat(256);
      const longFile = new File(['test'], longName, { type: 'text/plain' });
      const result = fileService.validateFile(longFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('File name is too long (maximum 255 characters)');
    });

    it('validates file name characters', () => {
      const invalidFile = new File(['test'], 'test/../file.txt', { type: 'text/plain' });
      const result = fileService.validateFile(invalidFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('File name contains invalid characters');
    });

    it('warns for large files', () => {
      const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.txt', { type: 'text/plain' });
      const result = fileService.validateFile(largeFile);
      
      expect(result.isValid).toBe(true);
      expect(result.warnings).toContain('Large file detected. Upload may take longer.');
    });

    it('warns for potentially dangerous file types', () => {
      const dangerousFile = new File(['test'], 'test.bat', { type: 'text/plain' });
      const result = fileService.validateFile(dangerousFile);
      
      expect(result.isValid).toBe(true);
      expect(result.warnings).toContain('This file type may be potentially dangerous');
    });

    it('validates valid file', () => {
      const validFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      const result = fileService.validateFile(validFile);
      
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('formatFileSize', () => {
    it('formats bytes correctly', () => {
      expect(fileService.formatFileSize(0)).toBe('0 Bytes');
      expect(fileService.formatFileSize(1024)).toBe('1 KB');
      expect(fileService.formatFileSize(1024 * 1024)).toBe('1 MB');
      expect(fileService.formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
    });
  });

  describe('getFileTypeCategory', () => {
    it('categorizes file types correctly', () => {
      expect(fileService.getFileTypeCategory('image/jpeg')).toBe('image');
      expect(fileService.getFileTypeCategory('video/mp4')).toBe('video');
      expect(fileService.getFileTypeCategory('audio/mpeg')).toBe('audio');
      expect(fileService.getFileTypeCategory('application/pdf')).toBe('document');
      expect(fileService.getFileTypeCategory('application/zip')).toBe('archive');
      expect(fileService.getFileTypeCategory('text/plain')).toBe('other');
    });
  });

  describe('isFileTypeSupported', () => {
    it('checks if file type is supported', () => {
      expect(fileService.isFileTypeSupported('image/jpeg')).toBe(true);
      expect(fileService.isFileTypeSupported('video/mp4')).toBe(true);
      expect(fileService.isFileTypeSupported('application/pdf')).toBe(true);
      expect(fileService.isFileTypeSupported('application/x-msdownload')).toBe(false);
    });
  });

  describe('calculateFileHash', () => {
    it('calculates file hash', async () => {
      const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
      const hash = await fileService.calculateFileHash(file);
      
      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash.length).toBe(64); // SHA-256 hash length
    });
  });

  describe('generatePreview', () => {
    it('generates preview for image files', async () => {
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const preview = await fileService.generatePreview(file);
      
      expect(preview).toBeDefined();
      expect(typeof preview).toBe('string');
    });

    it('generates preview for video files', async () => {
      const file = new File(['test'], 'test.mp4', { type: 'video/mp4' });
      const preview = await fileService.generatePreview(file);
      
      expect(preview).toBeDefined();
      expect(typeof preview).toBe('string');
    });

    it('rejects unsupported file types', async () => {
      const file = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      await expect(fileService.generatePreview(file)).rejects.toThrow('Preview not supported for this file type');
    });
  });

  describe('getFileUrl', () => {
    it('generates file URL', () => {
      const url = fileService.getFileUrl('test-id');
      expect(url).toBe('http://localhost:3000/api/files/test-id');
    });
  });

  describe('getThumbnailUrl', () => {
    it('generates thumbnail URL', () => {
      const url = fileService.getThumbnailUrl('test-id');
      expect(url).toBe('http://localhost:3000/api/files/test-id/thumbnail');
    });
  });

  describe('getUploadConfig', () => {
    it('returns upload configuration', () => {
      const config = fileService.getUploadConfig();
      
      expect(config).toHaveProperty('maxFileSize');
      expect(config).toHaveProperty('allowedTypes');
      expect(config).toHaveProperty('allowedExtensions');
      expect(config).toHaveProperty('maxFiles');
    });
  });

  describe('updateUploadConfig', () => {
    it('updates upload configuration', () => {
      const newConfig = { maxFileSize: 5 * 1024 * 1024 };
      fileService.updateUploadConfig(newConfig);
      
      const config = fileService.getUploadConfig();
      expect(config.maxFileSize).toBe(5 * 1024 * 1024);
    });
  });
});
