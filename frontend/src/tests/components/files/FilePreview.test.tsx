import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilePreview } from '../../../components/files/FilePreview';
import type { FilePreviewData } from '../../../types/file';

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

describe('FilePreview', () => {
  const createMockFilePreview = (overrides: Partial<FilePreviewData> = {}): FilePreviewData => ({
    file: new File(['test content'], 'test.txt', { type: 'text/plain' }),
    previewUrl: 'mock-preview-url',
    thumbnailUrl: 'mock-thumbnail-url',
    metadata: {
      id: 'test-id',
      name: 'test.txt',
      size: 1024,
      type: 'text/plain',
      mimeType: 'text/plain',
      lastModified: Date.now(),
    },
    isValid: true,
    validationErrors: [],
    ...overrides,
  });

  it('renders file preview with valid file', () => {
    const filePreview = createMockFilePreview();
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    expect(screen.getByText('test.txt')).toBeInTheDocument();
    expect(screen.getByText('1.0 KB')).toBeInTheDocument();
    expect(screen.getByText('Document')).toBeInTheDocument();
  });

  it('renders image thumbnail when available', () => {
    const filePreview = createMockFilePreview({
      file: new File(['test'], 'test.jpg', { type: 'image/jpeg' }),
      metadata: {
        id: 'test-id',
        name: 'test.jpg',
        size: 1024,
        type: 'image/jpeg',
        mimeType: 'image/jpeg',
        lastModified: Date.now(),
      },
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    const thumbnail = screen.getByAltText('test.jpg');
    expect(thumbnail).toBeInTheDocument();
    expect(thumbnail).toHaveAttribute('src', 'mock-thumbnail-url');
  });

  it('shows validation errors for invalid files', () => {
    const filePreview = createMockFilePreview({
      isValid: false,
      validationErrors: ['File too large', 'Invalid type'],
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    expect(screen.getByText('File too large')).toBeInTheDocument();
    expect(screen.getByText('Invalid type')).toBeInTheDocument();
  });

  it('handles remove button click', () => {
    const mockOnRemove = jest.fn();
    const filePreview = createMockFilePreview();
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={mockOnRemove}
        showRemove={true}
      />
    );

    const removeButton = screen.getByTitle('Remove file');
    fireEvent.click(removeButton);

    expect(mockOnRemove).toHaveBeenCalled();
  });

  it('does not show remove button when showRemove is false', () => {
    const filePreview = createMockFilePreview();
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
        showRemove={false}
      />
    );

    expect(screen.queryByTitle('Remove file')).not.toBeInTheDocument();
  });

  it('opens full preview for images', () => {
    const filePreview = createMockFilePreview({
      file: new File(['test'], 'test.jpg', { type: 'image/jpeg' }),
      metadata: {
        id: 'test-id',
        name: 'test.jpg',
        size: 1024,
        type: 'image/jpeg',
        mimeType: 'image/jpeg',
        lastModified: Date.now(),
      },
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    const previewContainer = screen.getByText('test.jpg').closest('div');
    fireEvent.click(previewContainer!);

    expect(screen.getByAltText('test.jpg')).toBeInTheDocument();
  });

  it('opens full preview for videos', () => {
    const filePreview = createMockFilePreview({
      file: new File(['test'], 'test.mp4', { type: 'video/mp4' }),
      metadata: {
        id: 'test-id',
        name: 'test.mp4',
        size: 1024,
        type: 'video/mp4',
        mimeType: 'video/mp4',
        lastModified: Date.now(),
      },
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    const previewContainer = screen.getByText('test.mp4').closest('div');
    fireEvent.click(previewContainer!);

    expect(screen.getByTitle('test.mp4')).toBeInTheDocument();
  });

  it('shows file dimensions for images', () => {
    const filePreview = createMockFilePreview({
      file: new File(['test'], 'test.jpg', { type: 'image/jpeg' }),
      metadata: {
        id: 'test-id',
        name: 'test.jpg',
        size: 1024,
        type: 'image/jpeg',
        mimeType: 'image/jpeg',
        lastModified: Date.now(),
        width: 1920,
        height: 1080,
      },
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    expect(screen.getByText('1920×1080')).toBeInTheDocument();
  });

  it('shows file duration for audio files', () => {
    const filePreview = createMockFilePreview({
      file: new File(['test'], 'test.mp3', { type: 'audio/mpeg' }),
      metadata: {
        id: 'test-id',
        name: 'test.mp3',
        size: 1024,
        type: 'audio/mpeg',
        mimeType: 'audio/mpeg',
        lastModified: Date.now(),
        duration: 180, // 3 minutes
      },
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    expect(screen.getByText('3:00')).toBeInTheDocument();
  });

  it('handles close button in full preview', () => {
    const filePreview = createMockFilePreview({
      file: new File(['test'], 'test.jpg', { type: 'image/jpeg' }),
      metadata: {
        id: 'test-id',
        name: 'test.jpg',
        size: 1024,
        type: 'image/jpeg',
        mimeType: 'image/jpeg',
        lastModified: Date.now(),
      },
    });
    
    render(
      <FilePreview
        filePreview={filePreview}
        onRemove={jest.fn()}
      />
    );

    const previewContainer = screen.getByText('test.jpg').closest('div');
    fireEvent.click(previewContainer!);

    const closeButton = screen.getByTitle('Close');
    fireEvent.click(closeButton);

    expect(screen.queryByAltText('test.jpg')).not.toBeInTheDocument();
  });
});
