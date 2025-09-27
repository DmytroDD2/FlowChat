import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { useAuth } from '../../hooks/useAuth';
import { useFormValidation, validationRules } from '../../utils/formValidation';
import type { LoginRequest } from '../../types/authentication';

/**
 * Login form component
 */
interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchToRegister?: () => void;
  onForgotPassword?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onSwitchToRegister,
  onForgotPassword,
}) => {
  const { login } = useAuth();
  const { errors, validateForm, setFieldTouched, getFieldError, clearErrors } = useFormValidation();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<LoginRequest>({
    email: '',
    password: '',
    rememberMe: false,
  });

  /**
   * Handle form input change
   */
  const handleInputChange = (field: keyof LoginRequest, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      clearErrors();
    }
  };

  /**
   * Validate form data
   */
  const validateFormData = (): boolean => {
    const formValidationRules = {
      email: [
        validationRules.required('Email is required'),
        validationRules.email('Please enter a valid email address'),
      ],
      password: [
        validationRules.required('Password is required'),
        validationRules.minLength(1, 'Password is required'),
      ],
    };

    return validateForm(formData, formValidationRules);
  };

  /**
   * Handle form submission
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateFormData()) {
      return;
    }

    setIsLoading(true);
    clearErrors();

    try {
      await login(formData);
      onSuccess?.();
    } catch (error) {
      console.error('Login error:', error);
      // Error is handled by the auth context
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle field blur
   */
  const handleFieldBlur = (field: keyof LoginRequest) => {
    setFieldTouched(field);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <Input
          label="Email address"
          type="email"
          placeholder="Enter your email"
          value={formData.email}
          onChange={(e) => handleInputChange('email', e.target.value)}
          onBlur={() => handleFieldBlur('email')}
          error={getFieldError('email')}
          required
          fullWidth
          disabled={isLoading}
        />
        
        <Input
          label="Password"
          type="password"
          placeholder="Enter your password"
          value={formData.password}
          onChange={(e) => handleInputChange('password', e.target.value)}
          onBlur={() => handleFieldBlur('password')}
          error={getFieldError('password')}
          required
          fullWidth
          disabled={isLoading}
        />
      </div>
      
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <input
            id="remember-me"
            name="remember-me"
            type="checkbox"
            checked={formData.rememberMe}
            onChange={(e) => handleInputChange('rememberMe', e.target.checked)}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            disabled={isLoading}
          />
          <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
            Remember me
          </label>
        </div>
        
        <div className="text-sm">
          <button
            type="button"
            onClick={onForgotPassword}
            className="font-medium text-blue-600 hover:text-blue-500 focus:outline-none focus:underline"
            disabled={isLoading}
          >
            Forgot your password?
          </button>
        </div>
      </div>
      
      <div>
        <button
          type="submit"
          className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5"
          disabled={isLoading}
        >
          {isLoading ? 'Signing in...' : 'Sign in'}
        </button>
      </div>

      <div className="text-center">
        <span className="text-sm text-gray-600">
          Don't have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-medium text-blue-600 hover:text-blue-500 focus:outline-none focus:underline"
            disabled={isLoading}
          >
            Create one here
          </button>
        </span>
      </div>
    </form>
  );
};
