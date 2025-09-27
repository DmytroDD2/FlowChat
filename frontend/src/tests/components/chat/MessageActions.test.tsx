import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MessageActions } from '../../../components/chat/MessageActions';

describe('MessageActions', () => {
  const mockProps = {
    messageId: 'test-message-id',
    isOwnMessage: true,
    onEdit: jest.fn(),
    onDelete: jest.fn(),
    onReply: jest.fn(),
    onCopy: jest.fn(),
    onForward: jest.fn(),
    onPin: jest.fn(),
    onUnpin: jest.fn(),
    isPinned: false,
    isSelected: false,
    onSelect: jest.fn(),
    showSelection: false
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders message actions button', () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    expect(actionsButton).toBeInTheDocument();
  });

  it('shows actions menu when clicked', async () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      expect(screen.getByText('Reply')).toBeInTheDocument();
      expect(screen.getByText('Copy')).toBeInTheDocument();
    });
  });

  it('calls onEdit when edit is clicked', async () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      const editButton = screen.getByText('Edit');
      fireEvent.click(editButton);
    });
    
    expect(mockProps.onEdit).toHaveBeenCalledWith('test-message-id');
  });

  it('calls onDelete when delete is clicked', async () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      const deleteButton = screen.getByText('Delete');
      fireEvent.click(deleteButton);
    });
    
    expect(mockProps.onDelete).toHaveBeenCalledWith('test-message-id');
  });

  it('calls onReply when reply is clicked', async () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      const replyButton = screen.getByText('Reply');
      fireEvent.click(replyButton);
    });
    
    expect(mockProps.onReply).toHaveBeenCalledWith('test-message-id');
  });

  it('shows selection checkbox when showSelection is true', () => {
    render(<MessageActions {...mockProps} showSelection={true} />);
    
    const selectionButton = screen.getByTitle('Select message');
    expect(selectionButton).toBeInTheDocument();
  });

  it('calls onSelect when selection checkbox is clicked', () => {
    render(<MessageActions {...mockProps} showSelection={true} />);
    
    const selectionButton = screen.getByTitle('Select message');
    fireEvent.click(selectionButton);
    
    expect(mockProps.onSelect).toHaveBeenCalledWith('test-message-id', true);
  });

  it('shows selected state when isSelected is true', () => {
    render(<MessageActions {...mockProps} showSelection={true} isSelected={true} />);
    
    const selectionButton = screen.getByTitle('Deselect message');
    expect(selectionButton).toBeInTheDocument();
  });

  it('shows pin/unpin button when pin functions are provided', async () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      expect(screen.getByText('Pin')).toBeInTheDocument();
    });
  });

  it('shows unpin when message is pinned', async () => {
    render(<MessageActions {...mockProps} isPinned={true} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      expect(screen.getByText('Unpin')).toBeInTheDocument();
    });
  });

  it('does not show edit/delete for non-own messages', async () => {
    render(<MessageActions {...mockProps} isOwnMessage={false} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      expect(screen.queryByText('Edit')).not.toBeInTheDocument();
      expect(screen.queryByText('Delete')).not.toBeInTheDocument();
    });
  });

  it('closes menu when backdrop is clicked', async () => {
    render(<MessageActions {...mockProps} />);
    
    const actionsButton = screen.getByTitle('Message actions');
    fireEvent.click(actionsButton);
    
    await waitFor(() => {
      expect(screen.getByText('Reply')).toBeInTheDocument();
    });
    
    // Click backdrop
    const backdrop = document.querySelector('.fixed.inset-0');
    if (backdrop) {
      fireEvent.click(backdrop);
    }
    
    await waitFor(() => {
      expect(screen.queryByText('Reply')).not.toBeInTheDocument();
    });
  });

  it('applies custom className', () => {
    const { container } = render(<MessageActions {...mockProps} className="custom-class" />);
    
    expect(container.firstChild).toHaveClass('custom-class');
  });
});
