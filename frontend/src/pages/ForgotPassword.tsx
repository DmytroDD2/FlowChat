import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { useAuth } from '../hooks/useAuth';
import { useFormValidation, validationRules } from '../utils/formValidation';

/**
 * Forgot password page component
 */
export const ForgotPassword: React.FC = () => {
  const { resetPassword, authState } = useAuth();
  const { errors, validateForm, setFieldTouched, getFieldError, clearErrors } = useFormValidation();
  const authError = authState.error;
  const isLoading = authState.isLoading;
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
  });

  /**
   * Handle form input change
   */
  const handleInputChange = (field: string, value: string) => {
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

    clearErrors();

    try {
      await resetPassword(formData.email);
      setIsSubmitted(true);
    } catch (error) {
      console.error('Password reset error:', error);
      // Error is handled by the auth context
    }
  };

  /**
   * Handle field blur
   */
  const handleFieldBlur = (field: string) => {
    setFieldTouched(field);
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="text-center">
            <div className="mx-auto h-12 w-12 text-green-600">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="mt-6 text-center text-3xl font-extrabold text-secondary-900">
              Check your email
            </h2>
            <p className="mt-2 text-center text-sm text-secondary-600">
              We've sent a password reset link to <strong>{formData.email}</strong>
            </p>
            <p className="mt-4 text-center text-sm text-secondary-600">
              Didn't receive the email? Check your spam folder or{' '}
              <button
                onClick={() => setIsSubmitted(false)}
                className="font-medium text-primary-600 hover:text-primary-500 focus:outline-none focus:underline"
              >
                try again
              </button>
            </p>
          </div>
          
          <div className="text-center">
            <Link
              to="/login"
              className="font-medium text-primary-600 hover:text-primary-500 focus:outline-none focus:underline"
            >
              Back to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-secondary-900">
            Reset your password
          </h2>
          <p className="mt-2 text-center text-sm text-secondary-600">
            Enter your email address and we'll send you a link to reset your password.
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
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
          </div>
          
          {authError && (
            <div className="rounded-md bg-red-50 p-4">
              <div className="text-sm text-red-700">{authError}</div>
            </div>
          )}
          
          <div>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              disabled={isLoading}
            >
              {isLoading ? 'Sending...' : 'Send reset link'}
            </Button>
          </div>
          
          <div className="text-center">
            <Link
              to="/login"
              className="font-medium text-primary-600 hover:text-primary-500 focus:outline-none focus:underline"
            >
              Back to login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
