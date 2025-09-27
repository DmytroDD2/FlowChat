import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MessageEditor } from '../../../components/chat/MessageEditor';

describe('MessageEditor', () => {
  const mockProps = {
    messageId: 'test-message-id',
    initialContent: 'Original message content',
    onSave: jest.fn(),
    onCancel: jest.fn(),
    placeholder: 'Edit message...',
    maxLength: 1000
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders with initial content', () => {
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    expect(textarea).toBeInTheDocument();
  });

  it('shows edit indicator', () => {
    render(<MessageEditor {...mockProps} />);
    
    expect(screen.getByText('Editing message')).toBeInTheDocument();
  });

  it('calls onSave when save button is clicked', async () => {
    mockProps.onSave.mockResolvedValue(undefined);
    
    render(<MessageEditor {...mockProps} />);
    
    const saveButton = screen.getByText('Save');
    fireEvent.click(saveButton);
    
    await waitFor(() => {
      expect(mockProps.onSave).toHaveBeenCalledWith('test-message-id', 'Original message content');
    });
  });

  it('calls onCancel when cancel button is clicked', () => {
    render(<MessageEditor {...mockProps} />);
    
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    
    expect(mockProps.onCancel).toHaveBeenCalledWith('test-message-id');
  });

  it('updates content when user types', async () => {
    const user = userEvent.setup();
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.clear(textarea);
    await user.type(textarea, 'New message content');
    
    expect(textarea).toHaveValue('New message content');
  });

  it('calls onSave when Enter is pressed', async () => {
    mockProps.onSave.mockResolvedValue(undefined);
    const user = userEvent.setup();
    
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.type(textarea, ' additional text');
    await user.keyboard('{Enter}');
    
    await waitFor(() => {
      expect(mockProps.onSave).toHaveBeenCalledWith('test-message-id', 'Original message content additional text');
    });
  });

  it('calls onCancel when Escape is pressed', async () => {
    const user = userEvent.setup();
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.keyboard('{Escape}');
    
    expect(mockProps.onCancel).toHaveBeenCalledWith('test-message-id');
  });

  it('does not save when content is unchanged', async () => {
    render(<MessageEditor {...mockProps} />);
    
    const saveButton = screen.getByText('Save');
    fireEvent.click(saveButton);
    
    expect(mockProps.onSave).not.toHaveBeenCalled();
    expect(mockProps.onCancel).toHaveBeenCalledWith('test-message-id');
  });

  it('disables save button for empty content', async () => {
    const user = userEvent.setup();
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.clear(textarea);
    
    const saveButton = screen.getByText('Save');
    expect(saveButton).toBeDisabled();
  });

  it('shows character count', async () => {
    const user = userEvent.setup();
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.type(textarea, ' additional text');
    
    expect(screen.getByText('24/1000')).toBeInTheDocument();
  });

  it('shows warning when approaching character limit', async () => {
    const user = userEvent.setup();
    render(<MessageEditor {...mockProps} maxLength={30} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.type(textarea, ' additional text');
    
    const charCount = screen.getByText('24/30');
    expect(charCount).toHaveClass('text-orange-500');
  });

  it('prevents typing beyond character limit', async () => {
    const user = userEvent.setup();
    render(<MessageEditor {...mockProps} maxLength={10} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await user.clear(textarea);
    await user.type(textarea, 'This is a very long message that should be truncated');
    
    expect(textarea).toHaveValue('This is a ');
  });

  it('shows loading state when saving', async () => {
    mockProps.onSave.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
    
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    await userEvent.type(textarea, ' additional text');
    
    const saveButton = screen.getByText('Save');
    fireEvent.click(saveButton);
    
    expect(screen.getByText('Saving...')).toBeInTheDocument();
    expect(saveButton).toBeDisabled();
  });

  it('shows keyboard shortcuts hint', () => {
    render(<MessageEditor {...mockProps} />);
    
    expect(screen.getByText(/Press.*Enter.*to save/)).toBeInTheDocument();
    expect(screen.getByText(/Esc.*to cancel/)).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const { container } = render(<MessageEditor {...mockProps} className="custom-class" />);
    
    expect(container.firstChild).toHaveClass('custom-class');
  });

  it('uses custom placeholder', () => {
    render(<MessageEditor {...mockProps} placeholder="Custom placeholder" />);
    
    const textarea = screen.getByPlaceholderText('Custom placeholder');
    expect(textarea).toBeInTheDocument();
  });

  it('auto-focuses and selects text on mount', () => {
    render(<MessageEditor {...mockProps} />);
    
    const textarea = screen.getByDisplayValue('Original message content');
    expect(textarea).toHaveFocus();
    
    // Check if text is selected (this might need to be adjusted based on implementation)
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe('Original message content'.length);
  });
});
