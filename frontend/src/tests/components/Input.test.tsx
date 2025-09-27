import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Input } from '../../components/common/Input';

describe('Input component', () => {
  it('should render with default props', () => {
    render(<Input placeholder="Enter text" />);
    const input = screen.getByPlaceholderText('Enter text');
    expect(input).toBeInTheDocument();
    expect(input).toHaveClass('input');
  });

  it('should render with label', () => {
    render(<Input label="Test Label" placeholder="Enter text" />);
    expect(screen.getByLabelText('Test Label')).toBeInTheDocument();
  });

  it('should render with different variants', () => {
    const { rerender } = render(<Input variant="default" placeholder="Default" />);
    expect(screen.getByPlaceholderText('Default')).toHaveClass('border-secondary-300');

    rerender(<Input variant="error" placeholder="Error" />);
    expect(screen.getByPlaceholderText('Error')).toHaveClass('border-error-500');

    rerender(<Input variant="success" placeholder="Success" />);
    expect(screen.getByPlaceholderText('Success')).toHaveClass('border-success-500');

    rerender(<Input variant="warning" placeholder="Warning" />);
    expect(screen.getByPlaceholderText('Warning')).toHaveClass('border-warning-500');
  });

  it('should render with different sizes', () => {
    const { rerender } = render(<Input size="sm" placeholder="Small" />);
    expect(screen.getByPlaceholderText('Small')).toHaveClass('h-8', 'text-xs');

    rerender(<Input size="md" placeholder="Medium" />);
    expect(screen.getByPlaceholderText('Medium')).toHaveClass('h-10', 'text-sm');

    rerender(<Input size="lg" placeholder="Large" />);
    expect(screen.getByPlaceholderText('Large')).toHaveClass('h-12', 'text-base');
  });

  it('should display error message', () => {
    render(<Input error="This field is required" placeholder="Test" />);
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    expect(screen.getByText('This field is required')).toHaveClass('text-error-600');
  });

  it('should display helper text', () => {
    render(<Input helperText="This is helpful text" placeholder="Test" />);
    expect(screen.getByText('This is helpful text')).toBeInTheDocument();
    expect(screen.getByText('This is helpful text')).toHaveClass('text-secondary-500');
  });

  it('should not display helper text when error is present', () => {
    render(
      <Input 
        error="This field is required" 
        helperText="This is helpful text" 
        placeholder="Test" 
      />
    );
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    expect(screen.queryByText('This is helpful text')).not.toBeInTheDocument();
  });

  it('should render with left and right icons', () => {
    const leftIcon = <span data-testid="left-icon">🔍</span>;
    const rightIcon = <span data-testid="right-icon">❌</span>;
    
    render(
      <Input 
        leftIcon={leftIcon} 
        rightIcon={rightIcon} 
        placeholder="With Icons" 
      />
    );
    
    expect(screen.getByTestId('left-icon')).toBeInTheDocument();
    expect(screen.getByTestId('right-icon')).toBeInTheDocument();
  });

  it('should handle full width', () => {
    render(<Input fullWidth placeholder="Full Width" />);
    expect(screen.getByPlaceholderText('Full Width')).toHaveClass('w-full');
  });

  it('should show required indicator', () => {
    render(<Input label="Required Field" isRequired placeholder="Test" />);
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('should handle input events', () => {
    const handleChange = vi.fn();
    render(<Input onChange={handleChange} placeholder="Test" />);
    
    const input = screen.getByPlaceholderText('Test');
    fireEvent.change(input, { target: { value: 'test value' } });
    
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('test value');
  });

  it('should apply custom className', () => {
    render(<Input className="custom-class" placeholder="Custom" />);
    expect(screen.getByPlaceholderText('Custom')).toHaveClass('custom-class');
  });

  it('should forward ref', () => {
    const ref = vi.fn();
    render(<Input ref={ref} placeholder="Ref Input" />);
    expect(ref).toHaveBeenCalled();
  });

  it('should have proper accessibility attributes', () => {
    render(
      <Input 
        label="Test Label" 
        error="Error message" 
        helperText="Helper text"
        placeholder="Test"
      />
    );
    
    const input = screen.getByPlaceholderText('Test');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAttribute('aria-describedby');
  });

  it('should have proper accessibility attributes when error is present', () => {
    render(
      <Input 
        label="Test Label" 
        error="Error message" 
        placeholder="Test"
      />
    );
    
    const input = screen.getByPlaceholderText('Test');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby');
  });
});
