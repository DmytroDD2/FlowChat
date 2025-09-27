import { renderHook, act } from '@testing-library/react';
import { ReactNode } from 'react';
import { AuthProvider } from '../../store/authContext';
import { useAuth, useFormValidation, validationRules } from '../../hooks/useAuth';
import type { LoginRequest, RegisterRequest } from '../../types/authentication';

// Mock the auth service
jest.mock('../../services/authService', () => ({
  authService: {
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
  },
}));

// Mock the token service
jest.mock('../../services/apiClient', () => ({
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
const TestWrapper = ({ children }: { children: ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('useAuth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should throw error when used outside AuthProvider', () => {
    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    expect(() => {
      renderHook(() => useAuth());
    }).toThrow('useAuth must be used within an AuthProvider');
    
    consoleSpy.mockRestore();
  });

  it('should return auth context when used within AuthProvider', () => {
    const { result } = renderHook(() => useAuth(), {
      wrapper: TestWrapper,
    });

    expect(result.current).toBeDefined();
    expect(result.current.authState).toBeDefined();
    expect(result.current.login).toBeDefined();
    expect(result.current.register).toBeDefined();
    expect(result.current.logout).toBeDefined();
  });
});

describe('useFormValidation', () => {
  it('should initialize with empty errors and touched state', () => {
    const { result } = renderHook(() => useFormValidation());

    expect(result.current.errors).toEqual({});
    expect(result.current.touched).toEqual({});
  });

  it('should validate form data correctly', () => {
    const { result } = renderHook(() => useFormValidation());

    const formData = {
      email: 'test@example.com',
      password: 'password123',
    };

    const validationRules = {
      email: [
        (value: string) => value ? null : 'Email is required',
        (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'Invalid email',
      ],
      password: [
        (value: string) => value ? null : 'Password is required',
        (value: string) => value.length >= 8 ? null : 'Password too short',
      ],
    };

    act(() => {
      const isValid = result.current.validateForm(formData, validationRules);
      expect(isValid).toBe(true);
    });
  });

  it('should set field as touched', () => {
    const { result } = renderHook(() => useFormValidation());

    act(() => {
      result.current.setFieldTouched('email');
    });

    expect(result.current.touched.email).toBe(true);
  });

  it('should clear errors', () => {
    const { result } = renderHook(() => useFormValidation());

    // First set some errors
    act(() => {
      result.current.validateForm(
        { email: '', password: '' },
        {
          email: [(value: string) => value ? null : 'Email required'],
          password: [(value: string) => value ? null : 'Password required'],
        }
      );
    });

    expect(Object.keys(result.current.errors).length).toBeGreaterThan(0);

    // Then clear them
    act(() => {
      result.current.clearErrors();
    });

    expect(result.current.errors).toEqual({});
    expect(result.current.touched).toEqual({});
  });

  it('should get field error only if touched', () => {
    const { result } = renderHook(() => useFormValidation());

    // Set error but don't touch field
    act(() => {
      result.current.validateForm(
        { email: '' },
        {
          email: [(value: string) => value ? null : 'Email required'],
        }
      );
    });

    expect(result.current.getFieldError('email')).toBe('');

    // Touch field and set error
    act(() => {
      result.current.setFieldTouched('email');
    });

    expect(result.current.getFieldError('email')).toBe('Email required');
  });
});

describe('validationRules', () => {
  describe('required', () => {
    it('should return error for empty value', () => {
      const rule = validationRules.required('Field is required');
      expect(rule('')).toBe('Field is required');
      expect(rule('   ')).toBe('Field is required');
    });

    it('should return null for non-empty value', () => {
      const rule = validationRules.required('Field is required');
      expect(rule('test')).toBeNull();
    });
  });

  describe('email', () => {
    it('should return error for invalid email', () => {
      const rule = validationRules.email('Invalid email');
      expect(rule('invalid-email')).toBe('Invalid email');
      expect(rule('test@')).toBe('Invalid email');
      expect(rule('@example.com')).toBe('Invalid email');
    });

    it('should return null for valid email', () => {
      const rule = validationRules.email('Invalid email');
      expect(rule('test@example.com')).toBeNull();
      expect(rule('user.name@domain.co.uk')).toBeNull();
    });

    it('should return null for empty value', () => {
      const rule = validationRules.email('Invalid email');
      expect(rule('')).toBeNull();
    });
  });

  describe('minLength', () => {
    it('should return error for value shorter than minimum', () => {
      const rule = validationRules.minLength(5, 'Too short');
      expect(rule('test')).toBe('Too short');
    });

    it('should return null for value meeting minimum length', () => {
      const rule = validationRules.minLength(5, 'Too short');
      expect(rule('test1')).toBeNull();
      expect(rule('testing')).toBeNull();
    });
  });

  describe('maxLength', () => {
    it('should return error for value longer than maximum', () => {
      const rule = validationRules.maxLength(5, 'Too long');
      expect(rule('testing')).toBe('Too long');
    });

    it('should return null for value within maximum length', () => {
      const rule = validationRules.maxLength(5, 'Too long');
      expect(rule('test')).toBeNull();
      expect(rule('test1')).toBeNull();
    });
  });

  describe('password', () => {
    it('should return error for weak password', () => {
      const rule = validationRules.password('Weak password');
      expect(rule('password')).toBe('Weak password');
      expect(rule('Password')).toBe('Weak password');
      expect(rule('Password1')).toBe('Weak password');
    });

    it('should return null for strong password', () => {
      const rule = validationRules.password('Weak password');
      expect(rule('Password1!')).toBeNull();
      expect(rule('MyStr0ng@Pass')).toBeNull();
    });

    it('should return null for empty value', () => {
      const rule = validationRules.password('Weak password');
      expect(rule('')).toBeNull();
    });
  });

  describe('confirmPassword', () => {
    it('should return error for mismatched passwords', () => {
      const rule = validationRules.confirmPassword('password123', 'Passwords do not match');
      expect(rule('password456')).toBe('Passwords do not match');
    });

    it('should return null for matching passwords', () => {
      const rule = validationRules.confirmPassword('password123', 'Passwords do not match');
      expect(rule('password123')).toBeNull();
    });
  });

  describe('username', () => {
    it('should return error for invalid username', () => {
      const rule = validationRules.username('Invalid username');
      expect(rule('ab')).toBe('Invalid username'); // Too short
      expect(rule('a'.repeat(21))).toBe('Invalid username'); // Too long
      expect(rule('user-name')).toBe('Invalid username'); // Invalid character
      expect(rule('user name')).toBe('Invalid username'); // Space
    });

    it('should return null for valid username', () => {
      const rule = validationRules.username('Invalid username');
      expect(rule('user123')).toBeNull();
      expect(rule('user_name')).toBeNull();
      expect(rule('User123')).toBeNull();
    });

    it('should return null for empty value', () => {
      const rule = validationRules.username('Invalid username');
      expect(rule('')).toBeNull();
    });
  });
});
