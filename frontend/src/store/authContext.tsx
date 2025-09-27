import React, { createContext, useReducer, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import { authService } from '../services/authService';
import { tokenService } from '../services/apiClient';
import type {
  AuthState,
  AuthContextType,
  LoginRequest,
  RegisterRequest,
  PasswordResetConfirm,
  ChangePasswordRequest,
} from '../types/authentication';
import type { User } from '../types/user';

/**
 * Authentication action types
 */
type AuthAction =
  | { type: 'AUTH_START' }
  | { type: 'AUTH_SUCCESS'; payload: User }
  | { type: 'AUTH_FAILURE'; payload: string }
  | { type: 'AUTH_LOGOUT' }
  | { type: 'AUTH_CLEAR_ERROR' }
  | { type: 'AUTH_UPDATE_USER'; payload: User }
  | { type: 'AUTH_SET_LOADING'; payload: boolean };

/**
 * Initial authentication state
 */
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  lastActivity: new Date().toISOString(),
};

/**
 * Authentication reducer
 */
const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'AUTH_START':
      return {
        ...state,
        isLoading: true,
        error: null,
      };

    case 'AUTH_SUCCESS':
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        lastActivity: new Date().toISOString(),
      };

    case 'AUTH_FAILURE':
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: action.payload,
        lastActivity: new Date().toISOString(),
      };

    case 'AUTH_LOGOUT':
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
        lastActivity: new Date().toISOString(),
      };

    case 'AUTH_CLEAR_ERROR':
      return {
        ...state,
        error: null,
      };

    case 'AUTH_UPDATE_USER':
      return {
        ...state,
        user: action.payload,
        lastActivity: new Date().toISOString(),
      };

    case 'AUTH_SET_LOADING':
      return {
        ...state,
        isLoading: action.payload,
      };

    default:
      return state;
  }
};

/**
 * Create authentication context
 */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Authentication provider component
 */
interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [authState, dispatch] = useReducer(authReducer, initialState);

  /**
   * Initialize authentication state on mount
   */
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        dispatch({ type: 'AUTH_START' });

        // Check if user is authenticated
        const isAuth = authService.isAuthenticated();
        
        if (isAuth) {
          // Try to get current user data
          try {
            const user = await authService.getCurrentUser();
            dispatch({ type: 'AUTH_SUCCESS', payload: user });
            authService.storeUser(user);
          } catch (error) {
            console.error('Error getting current user:', error);
            // If getting user fails, clear tokens and logout
            tokenService.clearStoredTokens();
            authService.clearStoredUser();
            dispatch({ type: 'AUTH_LOGOUT' });
          }
        } else {
          // Token is expired or doesn't exist, clear everything and logout
          tokenService.clearStoredTokens();
          authService.clearStoredUser();
          dispatch({ type: 'AUTH_LOGOUT' });
        }
      } catch (error) {
        console.error('Error during authentication initialization:', error);
        dispatch({ 
          type: 'AUTH_FAILURE', 
          payload: error instanceof Error ? error.message : 'Authentication failed' 
        });
      }
    };

    initializeAuth();
  }, []);

  /**
   * Login function
   */
  const login = useCallback(async (credentials: LoginRequest): Promise<void> => {
    try {
      dispatch({ type: 'AUTH_START' });
      
      const response = await authService.login(credentials);
      dispatch({ type: 'AUTH_SUCCESS', payload: response.user });
      authService.storeUser(response.user);
    } catch (error) {
      console.error('Error during login:', error);
      const errorMessage = error instanceof Error ? error.message : 'Login failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  /**
   * Register function
   */
  const register = useCallback(async (userData: RegisterRequest): Promise<void> => {
    try {
      dispatch({ type: 'AUTH_START' });
      
      const response = await authService.register(userData);
      dispatch({ type: 'AUTH_SUCCESS', payload: response.user });
      authService.storeUser(response.user);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Registration failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  /**
   * Logout function
   */
  const logout = useCallback(async (): Promise<void> => {
    try {
      await authService.logout();
    } catch (error) {
      console.warn('Logout error:', error);
    } finally {
      dispatch({ type: 'AUTH_LOGOUT' });
      authService.clearStoredUser();
    }
  }, []);

  /**
   * Refresh token function
   */
  const refreshToken = useCallback(async (): Promise<void> => {
    try {
      const response = await authService.refreshToken();
      dispatch({ type: 'AUTH_UPDATE_USER', payload: response.user });
      authService.storeUser(response.user);
    } catch (error) {
      dispatch({ type: 'AUTH_LOGOUT' });
      authService.clearStoredUser();
      throw error;
    }
  }, []);

  /**
   * Update user function
   */
  const updateUser = useCallback(async (userData: Partial<User>): Promise<void> => {
    try {
      const updatedUser = await authService.updateProfile(userData);
      dispatch({ type: 'AUTH_UPDATE_USER', payload: updatedUser });
      authService.storeUser(updatedUser);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Update failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  /**
   * Clear error function
   */
  const clearError = useCallback((): void => {
    dispatch({ type: 'AUTH_CLEAR_ERROR' });
  }, []);

  /**
   * Reset password function
   */
  const resetPassword = useCallback(async (email: string): Promise<void> => {
    try {
      await authService.requestPasswordReset({ email });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Password reset failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  /**
   * Confirm password reset function
   */
  const confirmPasswordReset = useCallback(async (data: PasswordResetConfirm): Promise<void> => {
    try {
      await authService.confirmPasswordReset(data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Password reset confirmation failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  /**
   * Change password function
   */
  const changePassword = useCallback(async (data: ChangePasswordRequest): Promise<void> => {
    try {
      await authService.changePassword(data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Password change failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  /**
   * Verify email function
   */
  const verifyEmail = useCallback(async (token: string): Promise<void> => {
    try {
      await authService.verifyEmail({ token });
      // Refresh user data after email verification
      if (authState.user) {
        const updatedUser = await authService.getCurrentUser();
        dispatch({ type: 'AUTH_UPDATE_USER', payload: updatedUser });
        authService.storeUser(updatedUser);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Email verification failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, [authState.user]);

  /**
   * Resend verification function
   */
  const resendVerification = useCallback(async (email: string): Promise<void> => {
    try {
      await authService.resendVerification({ email });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Resend verification failed';
      dispatch({ type: 'AUTH_FAILURE', payload: errorMessage });
      throw error;
    }
  }, []);

  const contextValue: AuthContextType = useMemo(() => ({
    authState,
    login,
    register,
    logout,
    refreshToken,
    updateUser,
    clearError,
    resetPassword,
    confirmPasswordReset,
    changePassword,
    verifyEmail,
    resendVerification,
  }), [
    authState,
    login,
    register,
    logout,
    refreshToken,
    updateUser,
    clearError,
    resetPassword,
    confirmPasswordReset,
    changePassword,
    verifyEmail,
    resendVerification,
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Export context for use in other files
 */
export { AuthContext };
