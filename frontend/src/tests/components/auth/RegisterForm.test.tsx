import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegisterForm } from '../../../components/auth/RegisterForm';
import { AuthProvider } from '../../../store/authContext';

// Mock the auth service
const mockRegister = jest.fn();
jest.mock('../../../services/authService', () => ({
  authService: {
    login: jest.fn(),
    register: mockRegister,
    logout: jest.fn(),
    refreshToken: jest.fn(),
    getCurrentUser: jest.fn(),
    updateProfile: jest.fn(),
    isAuthenticated: jest.fn(),
    getStoredUser: jest.fn(),
    storeUser: jest.fn(),
    clearStoredUser: jest.fn(),
  },
}));

// Mock the token service
jest.mock('../../../services/apiClient', () => ({
  tokenService: {
    getStoredToken: jest.fn(),
    getStoredRefreshToken: jest.fn(),
    clearStoredTokens: jest.fn(),
    setTokens: jest.fn(),
    isTokenExpired: jest.fn(),
  },
}));

/**
 * Test wrapper component
 */
const TestWrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('RegisterForm', () => {
  const mockOnSuccess = jest.fn();
  const mockOnSwitchToLogin = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render register form with all required fields', () => {
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /accept terms/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    expect(screen.getByText(/sign in here/i)).toBeInTheDocument();
  });

  it('should handle form input changes', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const firstNameInput = screen.getByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const usernameInput = screen.getByLabelText(/username/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

    await user.type(firstNameInput, 'John');
    await user.type(lastNameInput, 'Doe');
    await user.type(usernameInput, 'johndoe');
    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.type(confirmPasswordInput, 'Password123!');

    expect(firstNameInput).toHaveValue('John');
    expect(lastNameInput).toHaveValue('Doe');
    expect(usernameInput).toHaveValue('johndoe');
    expect(emailInput).toHaveValue('john@example.com');
    expect(passwordInput).toHaveValue('Password123!');
    expect(confirmPasswordInput).toHaveValue('Password123!');
  });

  it('should handle terms acceptance checkbox', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const termsCheckbox = screen.getByRole('checkbox', { name: /accept terms/i });
    
    expect(termsCheckbox).not.toBeChecked();
    
    await user.click(termsCheckbox);
    
    expect(termsCheckbox).toBeChecked();
  });

  it('should validate required fields', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const submitButton = screen.getByRole('button', { name: /create account/i });
    
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/first name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/last name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/username is required/i)).toBeInTheDocument();
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      expect(screen.getByText(/please confirm your password/i)).toBeInTheDocument();
    });
  });

  it('should validate email format', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    });
  });

  it('should validate password strength', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(passwordInput, 'weak');
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/password must be at least 8 characters with uppercase, lowercase, number and special character/i)).toBeInTheDocument();
    });
  });

  it('should validate password confirmation', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const passwordInput = screen.getByLabelText(/password/i);
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(passwordInput, 'Password123!');
    await user.type(confirmPasswordInput, 'DifferentPassword123!');
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    });
  });

  it('should validate username format', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const usernameInput = screen.getByLabelText(/username/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(usernameInput, 'ab'); // Too short
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/username must be 3-20 characters, letters, numbers, and underscores only/i)).toBeInTheDocument();
    });
  });

  it('should call onSuccess when registration is successful', async () => {
    const user = userEvent.setup();
    mockRegister.mockResolvedValueOnce({
      user: { id: '1', email: 'john@example.com' },
      accessToken: 'token',
      refreshToken: 'refresh',
      expiresIn: 3600,
    });

    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const firstNameInput = screen.getByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const usernameInput = screen.getByLabelText(/username/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    const termsCheckbox = screen.getByRole('checkbox', { name: /accept terms/i });
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(firstNameInput, 'John');
    await user.type(lastNameInput, 'Doe');
    await user.type(usernameInput, 'johndoe');
    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.type(confirmPasswordInput, 'Password123!');
    await user.click(termsCheckbox);
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        firstName: 'John',
        lastName: 'Doe',
        username: 'johndoe',
        email: 'john@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        acceptTerms: true,
      });
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('should handle registration errors', async () => {
    const user = userEvent.setup();
    const errorMessage = 'Email already exists';
    mockRegister.mockRejectedValueOnce(new Error(errorMessage));

    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const firstNameInput = screen.getByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const usernameInput = screen.getByLabelText(/username/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    const termsCheckbox = screen.getByRole('checkbox', { name: /accept terms/i });
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(firstNameInput, 'John');
    await user.type(lastNameInput, 'Doe');
    await user.type(usernameInput, 'johndoe');
    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.type(confirmPasswordInput, 'Password123!');
    await user.click(termsCheckbox);
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalled();
      expect(mockOnSuccess).not.toHaveBeenCalled();
    });
  });

  it('should call onSwitchToLogin when switch link is clicked', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const switchLink = screen.getByText(/sign in here/i);
    await user.click(switchLink);

    expect(mockOnSwitchToLogin).toHaveBeenCalled();
  });

  it('should disable form during submission', async () => {
    const user = userEvent.setup();
    mockRegister.mockImplementationOnce(() => new Promise(resolve => setTimeout(resolve, 100)));

    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const firstNameInput = screen.getByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const usernameInput = screen.getByLabelText(/username/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    const termsCheckbox = screen.getByRole('checkbox', { name: /accept terms/i });
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(firstNameInput, 'John');
    await user.type(lastNameInput, 'Doe');
    await user.type(usernameInput, 'johndoe');
    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.type(confirmPasswordInput, 'Password123!');
    await user.click(termsCheckbox);
    await user.click(submitButton);

    expect(submitButton).toBeDisabled();
    expect(submitButton).toHaveTextContent(/creating account/i);
    expect(firstNameInput).toBeDisabled();
    expect(lastNameInput).toBeDisabled();
    expect(usernameInput).toBeDisabled();
    expect(emailInput).toBeDisabled();
    expect(passwordInput).toBeDisabled();
    expect(confirmPasswordInput).toBeDisabled();
  });

  it('should disable submit button when terms are not accepted', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <RegisterForm
          onSuccess={mockOnSuccess}
          onSwitchToLogin={mockOnSwitchToLogin}
        />
      </TestWrapper>
    );

    const firstNameInput = screen.getByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const usernameInput = screen.getByLabelText(/username/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    await user.type(firstNameInput, 'John');
    await user.type(lastNameInput, 'Doe');
    await user.type(usernameInput, 'johndoe');
    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.type(confirmPasswordInput, 'Password123!');

    expect(submitButton).toBeDisabled();
  });
});
