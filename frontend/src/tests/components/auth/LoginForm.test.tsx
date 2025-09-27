import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from '../../../components/auth/LoginForm';
import { AuthProvider } from '../../../store/authContext';

// Mock the auth service
const mockLogin = jest.fn();
jest.mock('../../../services/authService', () => ({
  authService: {
    login: mockLogin,
    register: jest.fn(),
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

describe('LoginForm', () => {
  const mockOnSuccess = jest.fn();
  const mockOnSwitchToRegister = jest.fn();
  const mockOnForgotPassword = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render login form with all required fields', () => {
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /remember me/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByText(/forgot your password/i)).toBeInTheDocument();
    expect(screen.getByText(/create one here/i)).toBeInTheDocument();
  });

  it('should handle form input changes', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');

    expect(emailInput).toHaveValue('test@example.com');
    expect(passwordInput).toHaveValue('password123');
  });

  it('should handle remember me checkbox', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const rememberMeCheckbox = screen.getByRole('checkbox', { name: /remember me/i });
    
    expect(rememberMeCheckbox).not.toBeChecked();
    
    await user.click(rememberMeCheckbox);
    
    expect(rememberMeCheckbox).toBeChecked();
  });

  it('should validate required fields', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const submitButton = screen.getByRole('button', { name: /sign in/i });
    
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('should validate email format', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    });
  });

  it('should call onSuccess when login is successful', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValueOnce({
      user: { id: '1', email: 'test@example.com' },
      accessToken: 'token',
      refreshToken: 'refresh',
      expiresIn: 3600,
    });

    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        rememberMe: false,
      });
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('should handle login errors', async () => {
    const user = userEvent.setup();
    const errorMessage = 'Invalid credentials';
    mockLogin.mockRejectedValueOnce(new Error(errorMessage));

    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'wrongpassword');
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalled();
      expect(mockOnSuccess).not.toHaveBeenCalled();
    });
  });

  it('should call onSwitchToRegister when switch link is clicked', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const switchLink = screen.getByText(/create one here/i);
    await user.click(switchLink);

    expect(mockOnSwitchToRegister).toHaveBeenCalled();
  });

  it('should call onForgotPassword when forgot password link is clicked', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const forgotPasswordLink = screen.getByText(/forgot your password/i);
    await user.click(forgotPasswordLink);

    expect(mockOnForgotPassword).toHaveBeenCalled();
  });

  it('should disable form during submission', async () => {
    const user = userEvent.setup();
    mockLogin.mockImplementationOnce(() => new Promise(resolve => setTimeout(resolve, 100)));

    render(
      <TestWrapper>
        <LoginForm
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
          onForgotPassword={mockOnForgotPassword}
        />
      </TestWrapper>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);

    expect(submitButton).toBeDisabled();
    expect(submitButton).toHaveTextContent(/signing in/i);
    expect(emailInput).toBeDisabled();
    expect(passwordInput).toBeDisabled();
  });
});
