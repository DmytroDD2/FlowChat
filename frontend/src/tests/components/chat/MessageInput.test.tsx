import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MessageInput } from '../../../components/chat/MessageInput';
import type { FilePreviewData } from '../../../types/file';

// Mock the file components
jest.mock('../../../components/files/FileUpload', () => ({
  FileUpload: ({ onFilesSelected, onFilesRemoved }: any) => (
    <div data-testid="file-upload">
      <button onClick={() => onFilesSelected([])}>Add Files</button>
      <button onClick={() => onFilesRemoved(['test-id'])}>Remove Files</button>
    </div>
  ),
}));

jest.mock('../../../components/files/AttachmentButton', () => ({
  AttachmentButton: ({ onFilesSelected }: any) => (
    <button onClick={() => onFilesSelected({ length: 1 })} data-testid="attachment-button">
      Attach
    </button>
  ),
}));

describe('MessageInput', () => {
  const mockOnSendMessage = jest.fn();
  const mockOnTyping = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders message input interface', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    expect(screen.getByPlaceholderText('Type a message...')).toBeInTheDocument();
    expect(screen.getByTestId('attachment-button')).toBeInTheDocument();
  });

  it('handles text input and typing indicator', async () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: 'Hello world' } });

    expect(mockOnTyping).toHaveBeenCalledWith(true);

    // Wait for typing timeout
    await waitFor(() => {
      expect(mockOnTyping).toHaveBeenCalledWith(false);
    }, { timeout: 1500 });
  });

  it('sends text message on Enter key', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: 'Hello world' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(mockOnSendMessage).toHaveBeenCalledWith('Hello world', 'text', []);
  });

  it('sends message with Shift+Enter for new line', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: 'Line 1\nLine 2' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });

    expect(mockOnSendMessage).not.toHaveBeenCalled();
  });

  it('sends message on send button click', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    const sendButton = screen.getByTitle('Send message');
    
    fireEvent.change(input, { target: { value: 'Hello world' } });
    fireEvent.click(sendButton);

    expect(mockOnSendMessage).toHaveBeenCalledWith('Hello world', 'text', []);
  });

  it('does not send empty message', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    const sendButton = screen.getByTitle('Send message');
    
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(sendButton);

    expect(mockOnSendMessage).not.toHaveBeenCalled();
  });

  it('shows file upload interface when attachment button is clicked', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const attachmentButton = screen.getByTestId('attachment-button');
    fireEvent.click(attachmentButton);

    expect(screen.getByTestId('file-upload')).toBeInTheDocument();
  });

  it('handles file selection', async () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const attachmentButton = screen.getByTestId('attachment-button');
    fireEvent.click(attachmentButton);

    const addFilesButton = screen.getByText('Add Files');
    fireEvent.click(addFilesButton);

    // File upload should be handled by the FileUpload component
    expect(screen.getByTestId('file-upload')).toBeInTheDocument();
  });

  it('handles file removal', async () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const attachmentButton = screen.getByTestId('attachment-button');
    fireEvent.click(attachmentButton);

    const removeFilesButton = screen.getByText('Remove Files');
    fireEvent.click(removeFilesButton);

    // File removal should be handled by the FileUpload component
    expect(screen.getByTestId('file-upload')).toBeInTheDocument();
  });

  it('shows emoji picker when emoji button is clicked', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const emojiButton = screen.getByTitle('Add emoji');
    fireEvent.click(emojiButton);

    expect(screen.getByText('😀')).toBeInTheDocument();
  });

  it('adds emoji to message', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const emojiButton = screen.getByTitle('Add emoji');
    fireEvent.click(emojiButton);

    const emoji = screen.getByText('😀');
    fireEvent.click(emoji);

    const input = screen.getByPlaceholderText('Type a message...');
    expect(input).toHaveValue('😀');
  });

  it('closes emoji picker when emoji is selected', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
      />
    );

    const emojiButton = screen.getByTitle('Add emoji');
    fireEvent.click(emojiButton);

    const emoji = screen.getByText('😀');
    fireEvent.click(emoji);

    expect(screen.queryByText('😀')).not.toBeInTheDocument();
  });

  it('disables input when disabled prop is true', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
        disabled={true}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    const sendButton = screen.getByTitle('Send message');
    const attachmentButton = screen.getByTestId('attachment-button');

    expect(input).toBeDisabled();
    expect(sendButton).toBeDisabled();
    expect(attachmentButton).toBeDisabled();
  });

  it('uses custom placeholder', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
        placeholder="Custom placeholder"
      />
    );

    expect(screen.getByPlaceholderText('Custom placeholder')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
        className="custom-class"
      />
    );

    const container = screen.getByPlaceholderText('Type a message...').closest('div')?.parentElement;
    expect(container).toHaveClass('custom-class');
  });

  it('handles chatId prop', () => {
    render(
      <MessageInput
        onSendMessage={mockOnSendMessage}
        onTyping={mockOnTyping}
        chatId="test-chat-id"
      />
    );

    // ChatId should be passed to file upload components
    expect(screen.getByTestId('attachment-button')).toBeInTheDocument();
  });
});