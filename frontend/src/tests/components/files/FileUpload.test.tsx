import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileUpload } from '../../../components/files/FileUpload';
import type { FilePreviewData } from '../../../types/file';

// Mock the file service
jest.mock('../../../services/fileService', () => ({
  fileService: {
    validateFile: jest.fn(),
    generatePreview: jest.fn(),
  },
}));

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

describe('FileUpload', () => {
  const mockOnFilesSelected = jest.fn();
  const mockOnFilesRemoved = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders file upload interface', () => {
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
      />
    );

    expect(screen.getByText('Drop files here or click to browse')).toBeInTheDocument();
    expect(screen.getByText('Maximum 5 files, up to 10.0MB each')).toBeInTheDocument();
  });

  it('handles file selection via input', async () => {
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
      />
    );

    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const input = screen.getByRole('textbox', { hidden: true });
    
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalled();
    });
  });

  it('handles drag and drop', async () => {
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
      />
    );

    const dropZone = screen.getByText('Drop files here or click to browse').closest('div');
    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });

    fireEvent.dragOver(dropZone!);
    fireEvent.drop(dropZone!, { dataTransfer: { files: [file] } });

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalled();
    });
  });

  it('shows drag over state', () => {
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
      />
    );

    const dropZone = screen.getByText('Drop files here or click to browse').closest('div');
    
    fireEvent.dragOver(dropZone!);
    
    expect(dropZone).toHaveClass('border-blue-500', 'bg-blue-50');
  });

  it('validates file size', async () => {
    const largeFile = new File(['x'.repeat(11 * 1024 * 1024)], 'large.txt', { type: 'text/plain' });
    
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
        config={{ maxFileSize: 10 * 1024 * 1024 }}
      />
    );

    const input = screen.getByRole('textbox', { hidden: true });
    fireEvent.change(input, { target: { files: [largeFile] } });

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalledWith([]);
    });
  });

  it('validates file type', async () => {
    const invalidFile = new File(['test'], 'test.exe', { type: 'application/x-msdownload' });
    
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
      />
    );

    const input = screen.getByRole('textbox', { hidden: true });
    fireEvent.change(input, { target: { files: [invalidFile] } });

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalledWith([]);
    });
  });

  it('handles multiple files', async () => {
    const file1 = new File(['test1'], 'test1.txt', { type: 'text/plain' });
    const file2 = new File(['test2'], 'test2.txt', { type: 'text/plain' });
    
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
        multiple={true}
      />
    );

    const input = screen.getByRole('textbox', { hidden: true });
    fireEvent.change(input, { target: { files: [file1, file2] } });

    await waitFor(() => {
      expect(mockOnFilesSelected).toHaveBeenCalled();
    });
  });

  it('disables when disabled prop is true', () => {
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
        disabled={true}
      />
    );

    const input = screen.getByRole('textbox', { hidden: true });
    expect(input).toBeDisabled();
  });

  it('shows custom children when provided', () => {
    render(
      <FileUpload
        onFilesSelected={mockOnFilesSelected}
        onFilesRemoved={mockOnFilesRemoved}
      >
        <div>Custom upload interface</div>
      </FileUpload>
    );

    expect(screen.getByText('Custom upload interface')).toBeInTheDocument();
  });
});
