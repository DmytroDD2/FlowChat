import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Avatar, AvatarGroup } from '../../components/common/Avatar';

describe('Avatar component', () => {
  it('should render with name initials', () => {
    render(<Avatar name="John Doe" />);
    expect(screen.getByText('JD')).toBeInTheDocument();
  });

  it('should render with image when src is provided', () => {
    render(<Avatar name="John Doe" src="https://example.com/avatar.jpg" />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'https://example.com/avatar.jpg');
    expect(img).toHaveAttribute('alt', 'John Doe');
  });

  it('should render with different sizes', () => {
    const { rerender } = render(<Avatar name="John Doe" size="sm" />);
    expect(screen.getByText('JD')).toHaveClass('h-8', 'w-8');

    rerender(<Avatar name="John Doe" size="md" />);
    expect(screen.getByText('JD')).toHaveClass('h-10', 'w-10');

    rerender(<Avatar name="John Doe" size="lg" />);
    expect(screen.getByText('JD')).toHaveClass('h-12', 'w-12');

    rerender(<Avatar name="John Doe" size="xl" />);
    expect(screen.getByText('JD')).toHaveClass('h-16', 'w-16');

    rerender(<Avatar name="John Doe" size="2xl" />);
    expect(screen.getByText('JD')).toHaveClass('h-20', 'w-20');
  });

  it('should render with different variants', () => {
    const { rerender } = render(<Avatar name="John Doe" variant="circle" />);
    expect(screen.getByText('JD')).toHaveClass('rounded-full');

    rerender(<Avatar name="John Doe" variant="square" />);
    expect(screen.getByText('JD')).toHaveClass('rounded-none');

    rerender(<Avatar name="John Doe" variant="rounded" />);
    expect(screen.getByText('JD')).toHaveClass('rounded-lg');
  });

  it('should show status indicator when showStatus is true', () => {
    render(<Avatar name="John Doe" status="online" showStatus />);
    const statusIndicator = screen.getByRole('button').querySelector('div:last-child');
    expect(statusIndicator).toHaveClass('bg-success-500');
  });

  it('should not show status indicator when showStatus is false', () => {
    render(<Avatar name="John Doe" status="online" showStatus={false} />);
    const statusIndicator = screen.getByRole('button').querySelector('div:last-child');
    expect(statusIndicator).not.toHaveClass('bg-success-500');
  });

  it('should render different status indicators', () => {
    const { rerender } = render(<Avatar name="John Doe" status="online" showStatus />);
    let statusIndicator = screen.getByRole('button').querySelector('div:last-child');
    expect(statusIndicator).toHaveClass('bg-success-500');

    rerender(<Avatar name="John Doe" status="offline" showStatus />);
    statusIndicator = screen.getByRole('button').querySelector('div:last-child');
    expect(statusIndicator).toHaveClass('bg-secondary-400');

    rerender(<Avatar name="John Doe" status="away" showStatus />);
    statusIndicator = screen.getByRole('button').querySelector('div:last-child');
    expect(statusIndicator).toHaveClass('bg-warning-500');

    rerender(<Avatar name="John Doe" status="busy" showStatus />);
    statusIndicator = screen.getByRole('button').querySelector('div:last-child');
    expect(statusIndicator).toHaveClass('bg-error-500');
  });

  it('should handle click events', () => {
    const handleClick = vi.fn();
    render(<Avatar name="John Doe" onClick={handleClick} />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should apply custom className', () => {
    render(<Avatar name="John Doe" className="custom-class" />);
    expect(screen.getByRole('button')).toHaveClass('custom-class');
  });

  it('should generate consistent initials', () => {
    render(<Avatar name="John Michael Doe" />);
    expect(screen.getByText('JM')).toBeInTheDocument();
  });

  it('should handle single name', () => {
    render(<Avatar name="John" />);
    expect(screen.getByText('J')).toBeInTheDocument();
  });

  it('should handle empty name', () => {
    render(<Avatar name="" />);
    expect(screen.getByText('U')).toBeInTheDocument();
  });
});

describe('AvatarGroup component', () => {
  const avatars = [
    { name: 'John Doe', src: 'https://example.com/john.jpg' },
    { name: 'Jane Smith', src: 'https://example.com/jane.jpg' },
    { name: 'Bob Johnson', src: 'https://example.com/bob.jpg' },
    { name: 'Alice Brown', src: 'https://example.com/alice.jpg' },
  ];

  it('should render all avatars when under max limit', () => {
    render(<AvatarGroup avatars={avatars.slice(0, 2)} max={3} />);
    expect(screen.getByText('JD')).toBeInTheDocument();
    expect(screen.getByText('JS')).toBeInTheDocument();
  });

  it('should show remaining count when over max limit', () => {
    render(<AvatarGroup avatars={avatars} max={2} />);
    expect(screen.getByText('JD')).toBeInTheDocument();
    expect(screen.getByText('JS')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
  });

  it('should render with different sizes', () => {
    render(<AvatarGroup avatars={avatars.slice(0, 2)} size="lg" />);
    expect(screen.getByText('JD')).toHaveClass('h-12', 'w-12');
  });

  it('should render with different variants', () => {
    render(<AvatarGroup avatars={avatars.slice(0, 2)} variant="square" />);
    expect(screen.getByText('JD')).toHaveClass('rounded-none');
  });

  it('should apply custom className', () => {
    render(<AvatarGroup avatars={avatars.slice(0, 2)} className="custom-class" />);
    expect(screen.getByText('JD').closest('div')).toHaveClass('custom-class');
  });
});
