import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { useAuth } from '../../hooks/useAuth';
import { useFormValidation, validationRules } from '../../utils/formValidation';
import type { RegisterRequest } from '../../types/authentication';

/**
 * Register form component
 */
interface RegisterFormProps {
  onSuccess?: () => void;
  onSwitchToLogin?: () => void;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({
  onSuccess,
  onSwitchToLogin,
}) => {
  const { register } = useAuth();
  const { errors, validateForm, setFieldTouched, getFieldError, clearErrors } = useFormValidation();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<RegisterRequest>({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    acceptTerms: false,
  });

  /**
   * Handle form input change
   */
  const handleInputChange = (field: keyof RegisterRequest, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
    
    // Clear error for this specific field when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
    
    // If password changes, also validate confirm password
    if (field === 'password' && formData.confirmPassword) {
      setTimeout(() => validateField('confirmPassword'), 100);
    }
  };

  /**
   * Validate form data
   */
  const validateFormData = (): boolean => {
    console.log('🔍 validateFormData: Validating form data:', formData);
    
    const formValidationRules = {
      username: [
        validationRules.required('Username is required'),
        validationRules.username('Username must be 3-20 characters, letters, numbers, and underscores only'),
      ],
      email: [
        validationRules.required('Email is required'),
        validationRules.email('Please enter a valid email address'),
      ],
      password: [
        validationRules.required('Password is required'),
        validationRules.password('Password must be at least 8 characters with uppercase, lowercase, number and special character'),
      ],
      confirmPassword: [
        validationRules.required('Please confirm your password'),
        validationRules.confirmPassword(formData.password, 'Passwords do not match'),
      ],
      firstName: [
        validationRules.required('First name is required'),
        validationRules.minLength(2, 'First name must be at least 2 characters'),
        validationRules.maxLength(50, 'First name must be no more than 50 characters'),
      ],
      lastName: [
        validationRules.required('Last name is required'),
        validationRules.minLength(2, 'Last name must be at least 2 characters'),
        validationRules.maxLength(50, 'Last name must be no more than 50 characters'),
      ],
    };

    const isValid = validateForm(formData, formValidationRules);
    console.log('🔍 validateFormData: Validation result:', isValid);
    console.log('🔍 validateFormData: Current errors:', errors);
    
    // If validation failed, let's check each field individually and show errors
    if (!isValid) {
      console.log('🔍 validateFormData: Checking individual fields...');
      
      // Check each field and set errors for failed validations
      const newErrors: Record<string, string> = {};
      
      // Check username
      const usernameError = validationRules.username('Username must be 3-20 characters, letters, numbers, and underscores only')(formData.username);
      if (usernameError) newErrors.username = usernameError;
      
      // Check email
      const emailError = validationRules.email('Please enter a valid email address')(formData.email);
      if (emailError) newErrors.email = emailError;
      
      // Check password
      const passwordError = validationRules.password('Password must be at least 8 characters with uppercase, lowercase, number and special character')(formData.password);
      if (passwordError) newErrors.password = passwordError;
      
      // Check confirm password
      const confirmPasswordError = validationRules.confirmPassword(formData.password, 'Passwords do not match')(formData.confirmPassword);
      if (confirmPasswordError) newErrors.confirmPassword = confirmPasswordError;
      
      // Check first name
      const firstNameError = validationRules.minLength(2, 'First name must be at least 2 characters')(formData.firstName);
      if (firstNameError) newErrors.firstName = firstNameError;
      
      // Check last name
      const lastNameError = validationRules.minLength(2, 'Last name must be at least 2 characters')(formData.lastName);
      if (lastNameError) newErrors.lastName = lastNameError;
      
      console.log('🔍 validateFormData: Setting errors:', newErrors);
      setErrors(newErrors);
    }
    
    return isValid;
  };

  /**
   * Handle form submission
   */
  const handleSubmit = async (e: React.FormEvent) => {
    console.log('🔍 handleSubmit: Form submission started');
    e.preventDefault();
    
    console.log('🔍 handleSubmit: Current form data:', formData);
    console.log('🔍 handleSubmit: Accept terms:', formData.acceptTerms);
    
    if (!validateFormData()) {
      console.log('❌ handleSubmit: Form validation failed');
      return;
    }

    if (!formData.acceptTerms) {
      console.log('❌ handleSubmit: Terms not accepted');
      // Set error for terms acceptance
      setErrors({ acceptTerms: 'You must accept the terms and conditions' });
      return;
    }

    console.log('✅ handleSubmit: All validations passed, proceeding with registration');
    setIsLoading(true);
    clearErrors();

    try {
      console.log('🚀 Starting registration with data:', formData);
      await register(formData);
      console.log('✅ Registration successful');
      onSuccess?.();
    } catch (error) {
      console.error('❌ Registration error:', error);
      // Error is handled by the auth context
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle field blur
   */
  const handleFieldBlur = (field: keyof RegisterRequest) => {
    setFieldTouched(field);
    
    // Validate the field immediately when user leaves it
    validateField(field);
  };

  /**
   * Validate a single field
   */
  const validateField = (field: keyof RegisterRequest) => {
    let error = '';
    
    switch (field) {
      case 'username':
        if (!formData.username.trim()) {
          error = 'Username is required';
        } else if (!/^[a-zA-Z0-9_]{3,20}$/.test(formData.username)) {
          error = 'Username must be 3-20 characters, letters, numbers, and underscores only';
        }
        break;
        
      case 'email':
        if (!formData.email.trim()) {
          error = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
          error = 'Please enter a valid email address';
        }
        break;
        
      case 'password':
        if (!formData.password.trim()) {
          error = 'Password is required';
        } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(formData.password)) {
          error = 'Password must be at least 8 characters with uppercase, lowercase, number and special character';
        }
        break;
        
      case 'confirmPassword':
        if (!formData.confirmPassword.trim()) {
          error = 'Please confirm your password';
        } else if (formData.confirmPassword !== formData.password) {
          error = 'Passwords do not match';
        }
        break;
        
      case 'firstName':
        if (!formData.firstName.trim()) {
          error = 'First name is required';
        } else if (formData.firstName.length < 2) {
          error = 'First name must be at least 2 characters';
        } else if (formData.firstName.length > 50) {
          error = 'First name must be no more than 50 characters';
        }
        break;
        
      case 'lastName':
        if (!formData.lastName.trim()) {
          error = 'Last name is required';
        } else if (formData.lastName.length < 2) {
          error = 'Last name must be at least 2 characters';
        } else if (formData.lastName.length > 50) {
          error = 'Last name must be no more than 50 characters';
        }
        break;
    }
    
    // Set the error for this field
    setErrors(prev => ({
      ...prev,
      [field]: error
    }));
    
    return error === '';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="First name"
            type="text"
            placeholder="First name"
            value={formData.firstName}
            onChange={(e) => handleInputChange('firstName', e.target.value)}
            onBlur={() => handleFieldBlur('firstName')}
            error={getFieldError('firstName')}
            required
            disabled={isLoading}
          />
          <Input
            label="Last name"
            type="text"
            placeholder="Last name"
            value={formData.lastName}
            onChange={(e) => handleInputChange('lastName', e.target.value)}
            onBlur={() => handleFieldBlur('lastName')}
            error={getFieldError('lastName')}
            required
            disabled={isLoading}
          />
        </div>
        
        <Input
          label="Username"
          type="text"
          placeholder="Choose a username"
          value={formData.username}
          onChange={(e) => handleInputChange('username', e.target.value)}
          onBlur={() => handleFieldBlur('username')}
          error={getFieldError('username')}
          required
          fullWidth
          disabled={isLoading}
        />
        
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
        
        <div>
          <Input
            label="Password"
            type="password"
            placeholder="Create a password"
            value={formData.password}
            onChange={(e) => handleInputChange('password', e.target.value)}
            onBlur={() => handleFieldBlur('password')}
            error={getFieldError('password')}
            required
            fullWidth
            disabled={isLoading}
          />
          <div className="mt-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-sm font-semibold text-gray-700 mb-2">Password must contain:</p>
            <ul className="space-y-1.5">
              <li className={`flex items-center text-sm ${formData.password.length >= 8 ? 'text-green-600' : 'text-red-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full mr-2 ${formData.password.length >= 8 ? 'bg-green-500' : 'bg-red-500'}`}></span>
                At least 8 characters
              </li>
              <li className={`flex items-center text-sm ${/[a-z]/.test(formData.password) ? 'text-green-600' : 'text-red-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full mr-2 ${/[a-z]/.test(formData.password) ? 'bg-green-500' : 'bg-red-500'}`}></span>
                At least one lowercase letter
              </li>
              <li className={`flex items-center text-sm ${/[A-Z]/.test(formData.password) ? 'text-green-600' : 'text-red-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full mr-2 ${/[A-Z]/.test(formData.password) ? 'bg-green-500' : 'bg-red-500'}`}></span>
                At least one uppercase letter
              </li>
              <li className={`flex items-center text-sm ${/\d/.test(formData.password) ? 'text-green-600' : 'text-red-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full mr-2 ${/\d/.test(formData.password) ? 'bg-green-500' : 'bg-red-500'}`}></span>
                At least one number
              </li>
              <li className={`flex items-center text-sm ${/[@$!%*?&]/.test(formData.password) ? 'text-green-600' : 'text-red-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full mr-2 ${/[@$!%*?&]/.test(formData.password) ? 'bg-green-500' : 'bg-red-500'}`}></span>
                At least one special character (@$!%*?&)
              </li>
            </ul>
          </div>
        </div>
        
        <Input
          label="Confirm password"
          type="password"
          placeholder="Confirm your password"
          value={formData.confirmPassword}
          onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
          onBlur={() => handleFieldBlur('confirmPassword')}
          error={getFieldError('confirmPassword')}
          required
          fullWidth
          disabled={isLoading}
        />
      </div>
      
      <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <input
          id="accept-terms"
          name="accept-terms"
          type="checkbox"
          checked={formData.acceptTerms}
          onChange={(e) => handleInputChange('acceptTerms', e.target.checked)}
          className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mt-0.5"
          required
          disabled={isLoading}
        />
        <label htmlFor="accept-terms" className="text-sm text-gray-700 leading-relaxed">
          I agree to the{' '}
          <a href="/terms" className="text-blue-600 hover:text-blue-500 font-medium underline" target="_blank" rel="noopener noreferrer">
            Terms of Service
          </a>{' '}
          and{' '}
          <a href="/privacy" className="text-blue-600 hover:text-blue-500 font-medium underline" target="_blank" rel="noopener noreferrer">
            Privacy Policy
          </a>
        </label>
      </div>
      
      {getFieldError('acceptTerms') && (
        <p className="mt-1 text-sm text-red-600">{getFieldError('acceptTerms')}</p>
      )}
      
      <div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isLoading}
          disabled={isLoading || !formData.acceptTerms}
          onClick={() => console.log('🔍 Button clicked! Form data:', formData, 'Accept terms:', formData.acceptTerms)}
        >
          {isLoading ? 'Creating account...' : 'Create account'}
        </Button>
      </div>

      <div className="text-center pt-4 border-t border-gray-200">
        <span className="text-sm text-gray-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-semibold text-blue-600 hover:text-blue-500 focus:outline-none focus:underline transition-colors duration-200"
            disabled={isLoading}
          >
            Sign in here
          </button>
        </span>
      </div>
    </form>
  );
};
