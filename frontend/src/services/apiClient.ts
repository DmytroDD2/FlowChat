import axios from 'axios';
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import type { TokenResponse } from '../types/authentication';

/**
 * API client configuration
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const REQUEST_TIMEOUT = 10000; // 10 seconds

/**
 * Create axios instance with default configuration
 */
const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: API_BASE_URL,
    timeout: REQUEST_TIMEOUT,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor to add auth token
  client.interceptors.request.use(
    (config) => {
      const token = getStoredToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor to handle token refresh
  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true;

        try {
          const refreshToken = getStoredRefreshToken();
          if (refreshToken) {
            const response = await refreshAuthToken(refreshToken);
            if (response) {
              // Retry the original request with new token
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${response.accessToken}`;
              }
              return client(originalRequest);
            }
          }
        } catch (refreshError) {
          // Refresh failed, redirect to login
          clearStoredTokens();
          window.location.href = '/login';
        }
      }

      return Promise.reject(error);
    }
  );

  return client;
};

/**
 * Get stored access token
 */
const getStoredToken = (): string | null => {
  try {
    const token = localStorage.getItem('accessToken');
    return token;
  } catch (error) {
    console.error('❌ getStoredToken: Error retrieving token:', error);
    return null;
  }
};

/**
 * Get stored refresh token
 */
const getStoredRefreshToken = (): string | null => {
  try {
    return localStorage.getItem('refreshToken');
  } catch {
    return null;
  }
};

/**
 * Clear stored tokens
 */
const clearStoredTokens = (): void => {
  try {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('tokenExpiry');
  } catch {
    // Ignore errors
  }
};

/**
 * Refresh authentication token
 */
const refreshAuthToken = async (refreshToken: string): Promise<TokenResponse | null> => {
  try {
    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
      refresh_token: refreshToken, // Backend expects 'refresh_token', not 'refreshToken'
    });
    
    // Backend returns: { access_token, refresh_token, token_type, expires_in }
    // Frontend expects: { accessToken, refreshToken, tokenType, expiresIn }
    const backendData = response.data;
    return {
      accessToken: backendData.access_token,
      refreshToken: backendData.refresh_token,
      tokenType: backendData.token_type,
      expiresIn: backendData.expires_in
    };
  } catch {
    return null;
  }
};

/**
 * API client instance
 */
export const apiClient = createApiClient();

/**
 * API response wrapper
 */
export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  success: boolean;
  status: number;
}

/**
 * API error wrapper
 */
export interface ApiError {
  message: string;
  code?: string;
  field?: string;
  details?: Record<string, any>;
}

/**
 * Handle API errors
 */
export const handleApiError = (error: AxiosError): ApiError => {
  if (error.response) {
    // Server responded with error status
    const data = error.response.data as any;
    return {
      message: data.message || data.detail || 'An error occurred',
      code: data.code,
      field: data.field,
      details: data.details,
    };
  } else if (error.request) {
    // Request was made but no response received
    return {
      message: 'Network error. Please check your connection.',
      code: 'NETWORK_ERROR',
    };
  } else {
    // Something else happened
    return {
      message: error.message || 'An unexpected error occurred',
      code: 'UNKNOWN_ERROR',
    };
  }
};

/**
 * Make unauthenticated API request (for login, register, etc.)
 */
export const makeUnauthenticatedRequest = async <T>(
  config: AxiosRequestConfig
): Promise<ApiResponse<T>> => {
  try {
    console.log('🔍 makeUnauthenticatedRequest: Making request to:', config.url);
    console.log('🔍 makeUnauthenticatedRequest: With data:', config.data);
    const response: AxiosResponse<T> = await apiClient(config);
    console.log('🔍 makeUnauthenticatedRequest: Response received:', response.status, response.data);
    return {
      data: response.data,
      success: true,
      status: response.status,
    };
  } catch (error) {
    console.error('❌ makeUnauthenticatedRequest: Error:', error);
    const apiError = handleApiError(error as AxiosError);
    throw apiError;
  }
};

/**
 * Make authenticated API request
 */
export const makeAuthenticatedRequest = async <T>(
  config: AxiosRequestConfig
): Promise<ApiResponse<T>> => {
  try {
    // Check if token is expired before making request
    if (tokenService.isTokenExpired()) {
      throw new Error('Token has expired. Please log in again.');
    }
    
    const response: AxiosResponse<T> = await apiClient(config);
    return {
      data: response.data,
      success: true,
      status: response.status,
    };
  } catch (error) {
    const apiError = handleApiError(error as AxiosError);
    throw apiError;
  }
};

/**
 * Export token management functions
 */
export const tokenService = {
  getStoredToken,
  getStoredRefreshToken,
  clearStoredTokens,
  setTokens: (accessToken: string, refreshToken: string, expiresIn: number) => {
    try {
      const expiryTime = Date.now() + expiresIn * 1000;
      
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('tokenExpiry', expiryTime.toString());
      
    } catch (error) {
      console.error('❌ TokenService.setTokens: Error storing tokens:', error);
    }
  },
  isTokenExpired: (): boolean => {
    try {
      const expiry = localStorage.getItem('tokenExpiry');
      if (!expiry) return true;
      return Date.now() > parseInt(expiry);
    } catch {
      return true;
    }
  },
};
