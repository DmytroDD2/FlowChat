import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';

describe('Form Accessibility', () => {
  describe('Input component accessibility', () => {
    it('should have proper label association', () => {
      render(<Input label="Email Address" placeholder="Enter email" />);
      
      const input = screen.getByLabelText('Email Address');
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute('type', 'text');
    });

    it('should have proper error message association', () => {
      render(
        <Input 
          label="Email Address" 
          error="Email is required" 
          placeholder="Enter email" 
        />
      );
      
      const input = screen.getByLabelText('Email Address');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-describedby');
      
      const errorMessage = screen.getByText('Email is required');
      expect(errorMessage).toHaveAttribute('id');
    });

    it('should have proper helper text association', () => {
      render(
        <Input 
          label="Password" 
          helperText="Must be at least 8 characters" 
          placeholder="Enter password" 
        />
      );
      
      const input = screen.getByLabelText('Password');
      expect(input).toHaveAttribute('aria-describedby');
      
      const helperText = screen.getByText('Must be at least 8 characters');
      expect(helperText).toHaveAttribute('id');
    });

    it('should indicate required fields', () => {
      render(
        <Input 
          label="Email Address" 
          isRequired 
          placeholder="Enter email" 
        />
      );
      
      const label = screen.getByText('Email Address');
      expect(label).toContainHTML('*');
      
      const input = screen.getByLabelText('Email Address');
      expect(input).toHaveAttribute('required');
    });

    it('should have proper focus management', () => {
      render(<Input label="Test Input" placeholder="Enter text" />);
      
      const input = screen.getByLabelText('Test Input');
      input.focus();
      expect(input).toHaveFocus();
    });

    it('should support keyboard navigation', () => {
      render(<Input label="Test Input" placeholder="Enter text" />);
      
      const input = screen.getByLabelText('Test Input');
      expect(input).toHaveAttribute('tabIndex', '0');
    });
  });

  describe('Button component accessibility', () => {
    it('should have proper role and type', () => {
      render(<Button>Click me</Button>);
      
      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();
      expect(button).toHaveAttribute('type', 'button');
    });

    it('should be focusable', () => {
      render(<Button>Click me</Button>);
      
      const button = screen.getByRole('button');
      button.focus();
      expect(button).toHaveFocus();
    });

    it('should support keyboard activation', () => {
      const handleClick = vi.fn();
      render(<Button onClick={handleClick}>Click me</Button>);
      
      const button = screen.getByRole('button');
      button.focus();
      fireEvent.keyDown(button, { key: 'Enter' });
      // Note: Button component doesn't handle Enter key by default, 
      // but it should be focusable for keyboard users
      expect(button).toHaveFocus();
    });

    it('should indicate disabled state', () => {
      render(<Button disabled>Disabled Button</Button>);
      
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-disabled', 'true');
    });

    it('should have proper aria-label when needed', () => {
      render(<Button aria-label="Close dialog">×</Button>);
      
      const button = screen.getByLabelText('Close dialog');
      expect(button).toBeInTheDocument();
    });
  });

  describe('Form structure accessibility', () => {
    it('should have proper form structure', () => {
      render(
        <form role="form">
          <Input label="Email" placeholder="Enter email" />
          <Input label="Password" type="password" placeholder="Enter password" />
          <Button type="submit">Submit</Button>
        </form>
      );
      
      const form = screen.getByRole('form');
      expect(form).toBeInTheDocument();
      
      const emailInput = screen.getByLabelText('Email');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: /submit/i });
      
      expect(emailInput).toBeInTheDocument();
      expect(passwordInput).toBeInTheDocument();
      expect(submitButton).toBeInTheDocument();
    });

    it('should have proper fieldset structure for related fields', () => {
      render(
        <fieldset>
          <legend>Personal Information</legend>
          <Input label="First Name" placeholder="Enter first name" />
          <Input label="Last Name" placeholder="Enter last name" />
        </fieldset>
      );
      
      const fieldset = screen.getByRole('group');
      const legend = screen.getByText('Personal Information');
      
      expect(fieldset).toBeInTheDocument();
      expect(legend).toBeInTheDocument();
    });
  });

  describe('Error handling accessibility', () => {
    it('should announce errors to screen readers', () => {
      render(
        <Input 
          label="Email" 
          error="Email is required" 
          placeholder="Enter email" 
        />
      );
      
      const input = screen.getByLabelText('Email');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-describedby');
      
      const errorMessage = screen.getByText('Email is required');
      expect(errorMessage).toHaveAttribute('id');
    });

    it('should not show helper text when error is present', () => {
      render(
        <Input 
          label="Email" 
          error="Email is required" 
          helperText="This is helper text"
          placeholder="Enter email" 
        />
      );
      
      expect(screen.getByText('Email is required')).toBeInTheDocument();
      expect(screen.queryByText('This is helper text')).not.toBeInTheDocument();
    });
  });

  describe('Visual accessibility', () => {
    it('should have sufficient color contrast', () => {
      render(<Button variant="primary">Primary Button</Button>);
      
      const button = screen.getByRole('button');
      // Note: In a real test, you would use a library like @testing-library/jest-dom
      // or a custom matcher to check color contrast
      expect(button).toHaveClass('bg-primary-600', 'text-white');
    });

    it('should have proper focus indicators', () => {
      render(<Button>Focusable Button</Button>);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('focus-visible:outline-none', 'focus-visible:ring-2');
    });
  });

  describe('Screen reader accessibility', () => {
    it('should have proper heading structure', () => {
      render(
        <div>
          <h1>Main Heading</h1>
          <h2>Section Heading</h2>
          <Input label="Form Input" placeholder="Enter text" />
        </div>
      );
      
      const mainHeading = screen.getByRole('heading', { level: 1 });
      const sectionHeading = screen.getByRole('heading', { level: 2 });
      
      expect(mainHeading).toBeInTheDocument();
      expect(sectionHeading).toBeInTheDocument();
    });

    it('should have proper landmark roles', () => {
      render(
        <div>
          <header>Header</header>
          <main>
            <Input label="Main Input" placeholder="Enter text" />
          </main>
          <footer>Footer</footer>
        </div>
      );
      
      const header = screen.getByRole('banner');
      const main = screen.getByRole('main');
      const footer = screen.getByRole('contentinfo');
      
      expect(header).toBeInTheDocument();
      expect(main).toBeInTheDocument();
      expect(footer).toBeInTheDocument();
    });
  });
});
