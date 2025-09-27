import { makeAuthenticatedRequest, makeUnauthenticatedRequest, tokenService } from './apiClient';
import type {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  PasswordResetRequest,
  PasswordResetConfirm,
  ChangePasswordRequest,
  EmailVerificationRequest,
  ResendVerificationRequest,
} from '../types/authentication';
import type { User } from '../types/user';

// Backend response structure
interface BackendAuthResponse {
  user: User;
  token: {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
  };
}

/**
 * Authentication service class
 */
export class AuthService {
  /**
   * Login user with email and password
   */
  static async login(credentials: LoginRequest): Promise<AuthResponse> {
    try {
      const response = await makeUnauthenticatedRequest<BackendAuthResponse>({
        method: 'POST',
        url: '/auth/login',
        data: credentials,
      });

      if (response.success && response.data) {
        
        // Store tokens
        tokenService.setTokens(
          response.data.token.access_token,
          response.data.token.refresh_token,
          response.data.token.expires_in
        );
        
      }

      // Transform response to match AuthResponse interface
      const authResponse = {
        user: {
          ...response.data.user,
          id: response.data.user.id.toString() // Convert ID to string
        },
        accessToken: response.data.token.access_token,
        refreshToken: response.data.token.refresh_token,
        expiresIn: response.data.token.expires_in,
        tokenType: response.data.token.token_type
      };
      
      return authResponse;
    } catch (error) {
      console.error('❌ AuthService.login: Error:', error);
      throw error;
    }
  }

  /**
   * Register new user
   */
  static async register(userData: RegisterRequest): Promise<AuthResponse> {
    try {
      console.log('🔍 AuthService.register: Sending request with data:', userData);
      const response = await makeUnauthenticatedRequest<BackendAuthResponse>({
        method: 'POST',
        url: '/auth/register',
        data: userData,
      });

      console.log('🔍 AuthService.register: Received response:', response);

      if (response.success && response.data) {
        // Store tokens
        tokenService.setTokens(
          response.data.token.access_token,
          response.data.token.refresh_token,
          response.data.token.expires_in
        );
        console.log('🔍 AuthService.register: Tokens stored successfully');
      }

      // Transform response to match AuthResponse interface
      const authResponse = {
        user: {
          ...response.data.user,
          id: response.data.user.id.toString() // Convert ID to string
        },
        accessToken: response.data.token.access_token,
        refreshToken: response.data.token.refresh_token,
        expiresIn: response.data.token.expires_in,
        tokenType: response.data.token.token_type
      };
      
      console.log('🔍 AuthService.register: Returning auth response:', authResponse);
      return authResponse;
    } catch (error) {
      console.error('❌ AuthService.register: Error:', error);
      throw error;
    }
  }

  /**
   * Logout user
   */
  static async logout(): Promise<void> {
    try {
      // Call logout endpoint to invalidate tokens on server
      await makeAuthenticatedRequest({
        method: 'POST',
        url: '/auth/logout',
      });
    } catch (error) {
      // Even if logout fails on server, clear local tokens
      console.warn('Logout request failed, but clearing local tokens:', error);
    } finally {
      // Always clear local tokens
      tokenService.clearStoredTokens();
    }
  }

  /**
   * Refresh authentication token
   */
  static async refreshToken(): Promise<AuthResponse> {
    try {
      const refreshToken = tokenService.getStoredRefreshToken();
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await makeAuthenticatedRequest<BackendAuthResponse>({
        method: 'POST',
        url: '/auth/refresh',
        data: { refreshToken },
      });

      if (response.success && response.data) {
        // Update stored tokens
        tokenService.setTokens(
          response.data.token.access_token,
          response.data.token.refresh_token,
          response.data.token.expires_in
        );
      }

      // Transform response to match AuthResponse interface
      return {
        user: {
          ...response.data.user,
          id: response.data.user.id.toString() // Convert ID to string
        },
        accessToken: response.data.token.access_token,
        refreshToken: response.data.token.refresh_token,
        expiresIn: response.data.token.expires_in,
        tokenType: response.data.token.token_type
      };
    } catch (error) {
      // Clear tokens if refresh fails
      tokenService.clearStoredTokens();
      throw error;
    }
  }

  /**
   * Get current user profile
   */
  static async getCurrentUser(): Promise<User> {
    try {
      
      const response = await makeAuthenticatedRequest<User>({
        method: 'GET',
        url: '/users/me',
      });

      // Transform user data to ensure ID is a string
      return {
        ...response.data,
        id: response.data.id.toString() // Convert ID to string
      };
    } catch (error) {
      console.error('❌ AuthService.getCurrentUser: Error:', error);
      throw error;
    }
  }

  /**
   * Update user profile
   */
  static async updateProfile(userData: Partial<User>): Promise<User> {
    try {
      const response = await makeAuthenticatedRequest<User>({
        method: 'PATCH',
        url: '/auth/profile',
        data: userData,
      });

      // Transform user data to ensure ID is a string
      return {
        ...response.data,
        id: response.data.id.toString() // Convert ID to string
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Request password reset
   */
  static async requestPasswordReset(data: PasswordResetRequest): Promise<void> {
    try {
      await makeUnauthenticatedRequest({
        method: 'POST',
        url: '/auth/password-reset',
        data,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Confirm password reset
   */
  static async confirmPasswordReset(data: PasswordResetConfirm): Promise<void> {
    try {
      await makeUnauthenticatedRequest({
        method: 'POST',
        url: '/auth/password-reset/confirm',
        data,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Change password
   */
  static async changePassword(data: ChangePasswordRequest): Promise<void> {
    try {
      await makeAuthenticatedRequest({
        method: 'POST',
        url: '/auth/change-password',
        data,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Verify email address
   */
  static async verifyEmail(data: EmailVerificationRequest): Promise<void> {
    try {
      await makeAuthenticatedRequest({
        method: 'POST',
        url: '/auth/verify-email',
        data,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Resend email verification
   */
  static async resendVerification(data: ResendVerificationRequest): Promise<void> {
    try {
      await makeAuthenticatedRequest({
        method: 'POST',
        url: '/auth/resend-verification',
        data,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Check if user is authenticated
   */
  static isAuthenticated(): boolean {
    const token = tokenService.getStoredToken();
    const isExpired = tokenService.isTokenExpired();
    const isAuth = !!(token && !isExpired);
    
    
    // If token is expired, clear stored user data
    if (token && isExpired) {
      this.clearStoredUser();
    }
    
    return isAuth;
  }

  /**
   * Get stored user data (if available)
   */
  static getStoredUser(): User | null {
    try {
      const userData = localStorage.getItem('user');
      const user = userData ? JSON.parse(userData) : null;
      return user;
    } catch (error) {
      console.error('❌ AuthService.getStoredUser: Error parsing user data:', error);
      return null;
    }
  }

  /**
   * Store user data
   */
  static storeUser(user: User): void {
    try {
      localStorage.setItem('user', JSON.stringify(user));
    } catch (error) {
      console.error('❌ AuthService.storeUser: Error storing user:', error);
    }
  }

  /**
   * Clear stored user data
   */
  static clearStoredUser(): void {
    try {
      localStorage.removeItem('user');
    } catch {
      // Ignore errors
    }
  }
}

/**
 * Export service instance
 */
export const authService = AuthService;
