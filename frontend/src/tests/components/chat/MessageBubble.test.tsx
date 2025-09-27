import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MessageBubble } from '../../../components/chat/MessageBubble';
import { Message } from '../../../types/message';
import { User } from '../../../types/user';

const mockUser: User = {
  id: '1',
  username: 'testuser',
  first_name: 'Test',
  last_name: 'User',
  email: 'test@example.com',
  is_online: true,
  avatar_url: undefined,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

const mockMessage: Message = {
  id: '1',
  content: 'Hello, world!',
  sender_id: '1',
  chat_id: '1',
  type: 'text',
  status: 'read',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

const mockOtherUserMessage: Message = {
  id: '2',
  content: 'Hi there!',
  sender_id: '2',
  chat_id: '1',
  type: 'text',
  status: 'read',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

describe('MessageBubble', () => {
  it('renders message content correctly', () => {
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
      />
    );

    expect(screen.getByText('Hello, world!')).toBeInTheDocument();
  });

  it('shows own message on the right side', () => {
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
      />
    );

    const messageContainer = screen.getByText('Hello, world!').closest('div');
    expect(messageContainer?.parentElement).toHaveClass('justify-end');
  });

  it('shows other user message on the left side', () => {
    render(
      <MessageBubble
        message={mockOtherUserMessage}
        currentUser={mockUser}
      />
    );

    const messageContainer = screen.getByText('Hi there!').closest('div');
    expect(messageContainer?.parentElement).toHaveClass('justify-start');
  });

  it('displays message timestamp', () => {
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
      />
    );

    // The timestamp should be displayed
    expect(screen.getByText(/AM|PM|ago|now/)).toBeInTheDocument();
  });

  it('shows message status for own messages', () => {
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
      />
    );

    // Should show read status icon
    const statusIcon = screen.getByRole('img', { hidden: true });
    expect(statusIcon).toBeInTheDocument();
  });

  it('calls onEdit when edit button is clicked', () => {
    const onEdit = vi.fn();
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
        onEdit={onEdit}
      />
    );

    const editButton = screen.getByTitle('Edit');
    fireEvent.click(editButton);

    expect(onEdit).toHaveBeenCalledWith('1', 'Hello, world!');
  });

  it('calls onDelete when delete button is clicked', () => {
    const onDelete = vi.fn();
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
        onDelete={onDelete}
      />
    );

    const deleteButton = screen.getByTitle('Delete');
    fireEvent.click(deleteButton);

    expect(onDelete).toHaveBeenCalledWith('1');
  });

  it('calls onReply when reply button is clicked', () => {
    const onReply = vi.fn();
    render(
      <MessageBubble
        message={mockMessage}
        currentUser={mockUser}
        onReply={onReply}
      />
    );

    const replyButton = screen.getByTitle('Reply');
    fireEvent.click(replyButton);

    expect(onReply).toHaveBeenCalledWith('1');
  });

  it('does not show edit/delete buttons for other user messages', () => {
    render(
      <MessageBubble
        message={mockOtherUserMessage}
        currentUser={mockUser}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.queryByTitle('Edit')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Delete')).not.toBeInTheDocument();
  });

  it('renders image message correctly', () => {
    const imageMessage: Message = {
      ...mockMessage,
      type: 'image',
      file_url: 'https://example.com/image.jpg',
      content: 'Check this out!'
    };

    render(
      <MessageBubble
        message={imageMessage}
        currentUser={mockUser}
      />
    );

    expect(screen.getByAltText('Shared image')).toBeInTheDocument();
    expect(screen.getByText('Check this out!')).toBeInTheDocument();
  });

  it('renders file message correctly', () => {
    const fileMessage: Message = {
      ...mockMessage,
      type: 'file',
      file_url: 'https://example.com/document.pdf',
      file_name: 'document.pdf',
      file_size: 1024,
      content: 'Here is the document'
    };

    render(
      <MessageBubble
        message={fileMessage}
        currentUser={mockUser}
      />
    );

    expect(screen.getByText('document.pdf')).toBeInTheDocument();
    expect(screen.getByText('1.0 KB')).toBeInTheDocument();
    expect(screen.getByText('Here is the document')).toBeInTheDocument();
  });

  it('shows different status icons based on message status', () => {
    const sentMessage: Message = {
      ...mockMessage,
      status: 'sent'
    };

    render(
      <MessageBubble
        message={sentMessage}
        currentUser={mockUser}
      />
    );

    // Should show sent status icon
    const statusIcon = screen.getByRole('img', { hidden: true });
    expect(statusIcon).toBeInTheDocument();
  });
});


