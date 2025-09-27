import { mediaService } from '../../../services/mediaService';

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

describe('MediaService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('isImage', () => {
    it('identifies image files correctly', () => {
      const imageFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const nonImageFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.isImage(imageFile)).toBe(true);
      expect(mediaService.isImage(nonImageFile)).toBe(false);
    });
  });

  describe('isVideo', () => {
    it('identifies video files correctly', () => {
      const videoFile = new File(['test'], 'test.mp4', { type: 'video/mp4' });
      const nonVideoFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.isVideo(videoFile)).toBe(true);
      expect(mediaService.isVideo(nonVideoFile)).toBe(false);
    });
  });

  describe('isAudio', () => {
    it('identifies audio files correctly', () => {
      const audioFile = new File(['test'], 'test.mp3', { type: 'audio/mpeg' });
      const nonAudioFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.isAudio(audioFile)).toBe(true);
      expect(mediaService.isAudio(nonAudioFile)).toBe(false);
    });
  });

  describe('isDocument', () => {
    it('identifies document files correctly', () => {
      const pdfFile = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const wordFile = new File(['test'], 'test.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const nonDocumentFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.isDocument(pdfFile)).toBe(true);
      expect(mediaService.isDocument(wordFile)).toBe(true);
      expect(mediaService.isDocument(nonDocumentFile)).toBe(false);
    });
  });

  describe('isArchive', () => {
    it('identifies archive files correctly', () => {
      const zipFile = new File(['test'], 'test.zip', { type: 'application/zip' });
      const rarFile = new File(['test'], 'test.rar', { type: 'application/x-rar-compressed' });
      const nonArchiveFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.isArchive(zipFile)).toBe(true);
      expect(mediaService.isArchive(rarFile)).toBe(true);
      expect(mediaService.isArchive(nonArchiveFile)).toBe(false);
    });
  });

  describe('getFileTypeCategory', () => {
    it('categorizes files correctly', () => {
      const imageFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const videoFile = new File(['test'], 'test.mp4', { type: 'video/mp4' });
      const audioFile = new File(['test'], 'test.mp3', { type: 'audio/mpeg' });
      const documentFile = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const archiveFile = new File(['test'], 'test.zip', { type: 'application/zip' });
      const otherFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.getFileTypeCategory(imageFile)).toBe('image');
      expect(mediaService.getFileTypeCategory(videoFile)).toBe('video');
      expect(mediaService.getFileTypeCategory(audioFile)).toBe('audio');
      expect(mediaService.getFileTypeCategory(documentFile)).toBe('document');
      expect(mediaService.getFileTypeCategory(archiveFile)).toBe('archive');
      expect(mediaService.getFileTypeCategory(otherFile)).toBe('other');
    });
  });

  describe('getFileIcon', () => {
    it('returns appropriate icons for different file types', () => {
      const imageFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const videoFile = new File(['test'], 'test.mp4', { type: 'video/mp4' });
      const audioFile = new File(['test'], 'test.mp3', { type: 'audio/mpeg' });
      const pdfFile = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const wordFile = new File(['test'], 'test.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const excelFile = new File(['test'], 'test.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const powerpointFile = new File(['test'], 'test.pptx', { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
      const archiveFile = new File(['test'], 'test.zip', { type: 'application/zip' });
      const otherFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(mediaService.getFileIcon(imageFile)).toBe('🖼️');
      expect(mediaService.getFileIcon(videoFile)).toBe('🎥');
      expect(mediaService.getFileIcon(audioFile)).toBe('🎵');
      expect(mediaService.getFileIcon(pdfFile)).toBe('📄');
      expect(mediaService.getFileIcon(wordFile)).toBe('📝');
      expect(mediaService.getFileIcon(excelFile)).toBe('📊');
      expect(mediaService.getFileIcon(powerpointFile)).toBe('📈');
      expect(mediaService.getFileIcon(archiveFile)).toBe('📦');
      expect(mediaService.getFileIcon(otherFile)).toBe('📎');
    });
  });

  describe('formatFileSize', () => {
    it('formats file sizes correctly', () => {
      expect(mediaService.formatFileSize(0)).toBe('0 Bytes');
      expect(mediaService.formatFileSize(1024)).toBe('1 KB');
      expect(mediaService.formatFileSize(1024 * 1024)).toBe('1 MB');
      expect(mediaService.formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
      expect(mediaService.formatFileSize(1024 * 1024 * 1024 * 1024)).toBe('1 TB');
    });
  });

  describe('createPreviewUrl', () => {
    it('creates preview URL for file', () => {
      const file = new File(['test'], 'test.txt', { type: 'text/plain' });
      const url = mediaService.createPreviewUrl(file);
      
      expect(url).toBe('mock-url');
      expect(global.URL.createObjectURL).toHaveBeenCalledWith(file);
    });
  });

  describe('revokePreviewUrl', () => {
    it('revokes preview URL', () => {
      const url = 'mock-url';
      mediaService.revokePreviewUrl(url);
      
      expect(global.URL.revokeObjectURL).toHaveBeenCalledWith(url);
    });
  });

  describe('calculateFileHash', () => {
    it('calculates file hash', async () => {
      const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
      const hash = await mediaService.calculateFileHash(file);
      
      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash.length).toBe(64); // SHA-256 hash length
    });
  });

  describe('createFileMetadata', () => {
    it('creates metadata for text file', async () => {
      const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
      const metadata = await mediaService.createFileMetadata(file);
      
      expect(metadata.name).toBe('test.txt');
      expect(metadata.size).toBe(12); // 'test content' length
      expect(metadata.type).toBe('text/plain');
      expect(metadata.mimeType).toBe('text/plain');
      expect(metadata.category).toBe('other');
    });

    it('creates metadata for image file', async () => {
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const metadata = await mediaService.createFileMetadata(file);
      
      expect(metadata.name).toBe('test.jpg');
      expect(metadata.type).toBe('image/jpeg');
      expect(metadata.mimeType).toBe('image/jpeg');
      expect(metadata.category).toBe('image');
    });
  });
});
