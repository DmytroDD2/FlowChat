import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthGuard, PublicRoute } from '../../../components/auth/AuthGuard';
import { AuthProvider } from '../../../store/authContext';

// Mock the auth service
const mockAuthService = {
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  refreshToken: jest.fn(),
  getCurrentUser: jest.fn(),
  updateProfile: jest.fn(),
  isAuthenticated: jest.fn(),
  getStoredUser: jest.fn(),
  storeUser: jest.fn(),
  clearStoredUser: jest.fn(),
};

jest.mock('../../../services/authService', () => ({
  authService: mockAuthService,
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
  <BrowserRouter>
    <AuthProvider>{children}</AuthProvider>
  </BrowserRouter>
);

describe('AuthGuard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render children when authentication is required and user is authenticated', () => {
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getStoredUser.mockReturnValue({ id: '1', email: 'test@example.com' });

    render(
      <TestWrapper>
        <AuthGuard requireAuth={true}>
          <div>Protected Content</div>
        </AuthGuard>
      </TestWrapper>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('should not render children when authentication is required but user is not authenticated', () => {
    mockAuthService.isAuthenticated.mockReturnValue(false);
    mockAuthService.getStoredUser.mockReturnValue(null);

    render(
      <TestWrapper>
        <AuthGuard requireAuth={true}>
          <div>Protected Content</div>
        </AuthGuard>
      </TestWrapper>
    );

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('should render children when authentication is not required and user is not authenticated', () => {
    mockAuthService.isAuthenticated.mockReturnValue(false);
    mockAuthService.getStoredUser.mockReturnValue(null);

    render(
      <TestWrapper>
        <AuthGuard requireAuth={false}>
          <div>Public Content</div>
        </AuthGuard>
      </TestWrapper>
    );

    expect(screen.getByText('Public Content')).toBeInTheDocument();
  });

  it('should not render children when authentication is not required but user is authenticated', () => {
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getStoredUser.mockReturnValue({ id: '1', email: 'test@example.com' });

    render(
      <TestWrapper>
        <AuthGuard requireAuth={false}>
          <div>Public Content</div>
        </AuthGuard>
      </TestWrapper>
    );

    expect(screen.queryByText('Public Content')).not.toBeInTheDocument();
  });

  it('should show loading state while determining authentication', () => {
    mockAuthService.isAuthenticated.mockReturnValue(false);
    mockAuthService.getStoredUser.mockReturnValue(null);

    render(
      <TestWrapper>
        <AuthGuard requireAuth={true}>
          <div>Protected Content</div>
        </AuthGuard>
      </TestWrapper>
    );

    // The loading state should be shown initially
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });
});


describe('PublicRoute', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render children when user is not authenticated', () => {
    mockAuthService.isAuthenticated.mockReturnValue(false);
    mockAuthService.getStoredUser.mockReturnValue(null);

    render(
      <TestWrapper>
        <PublicRoute>
          <div>Public Content</div>
        </PublicRoute>
      </TestWrapper>
    );

    expect(screen.getByText('Public Content')).toBeInTheDocument();
  });

  it('should not render children when user is authenticated', () => {
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getStoredUser.mockReturnValue({ id: '1', email: 'test@example.com' });

    render(
      <TestWrapper>
        <PublicRoute>
          <div>Public Content</div>
        </PublicRoute>
      </TestWrapper>
    );

    expect(screen.queryByText('Public Content')).not.toBeInTheDocument();
  });

  it('should show loading state while determining authentication', () => {
    mockAuthService.isAuthenticated.mockReturnValue(false);
    mockAuthService.getStoredUser.mockReturnValue(null);

    render(
      <TestWrapper>
        <PublicRoute>
          <div>Public Content</div>
        </PublicRoute>
      </TestWrapper>
    );

    // The loading state should be shown initially
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('should show custom fallback when provided', () => {
    mockAuthService.isAuthenticated.mockReturnValue(false);
    mockAuthService.getStoredUser.mockReturnValue(null);

    render(
      <TestWrapper>
        <PublicRoute fallback={<div>Custom Loading</div>}>
          <div>Public Content</div>
        </PublicRoute>
      </TestWrapper>
    );

    expect(screen.getByText('Custom Loading')).toBeInTheDocument();
  });
});
