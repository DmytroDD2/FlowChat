import { useState, useCallback } from 'react';

/**
 * Validation rule type
 */
export type ValidationRule = (value: string) => string | null;

/**
 * Custom hook for form validation
 */
export const useFormValidation = () => {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const validateField = useCallback((name: string, value: string, rules: ValidationRule[]) => {
    const fieldErrors: string[] = [];

    for (const rule of rules) {
      const error = rule(value);
      if (error) {
        fieldErrors.push(error);
      }
    }

    setErrors(prev => ({
      ...prev,
      [name]: fieldErrors[0] || '',
    }));

    return fieldErrors.length === 0;
  }, []);

  const validateForm = useCallback((formData: Record<string, string>, validationRules: Record<string, ValidationRule[]>) => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    for (const [field, rules] of Object.entries(validationRules)) {
      const value = formData[field] || '';
      const fieldErrors: string[] = [];

      for (const rule of rules) {
        const error = rule(value);
        if (error) {
          fieldErrors.push(error);
        }
      }

      if (fieldErrors.length > 0) {
        newErrors[field] = fieldErrors[0];
        isValid = false;
      }
    }

    setErrors(newErrors);
    return isValid;
  }, []);

  const setFieldTouched = useCallback((name: string) => {
    setTouched(prev => ({
      ...prev,
      [name]: true,
    }));
  }, []);

  const clearErrors = useCallback(() => {
    setErrors({});
    setTouched({});
  }, []);

  const getFieldError = useCallback((name: string) => {
    return touched[name] ? errors[name] : '';
  }, [errors, touched]);

  return {
    errors,
    touched,
    validateField,
    validateForm,
    setFieldTouched,
    clearErrors,
    getFieldError,
  };
};

/**
 * Common validation rules
 */
export const validationRules = {
  required: (message = 'This field is required'): ValidationRule => 
    (value: string) => value.trim() === '' ? message : null,

  email: (message = 'Please enter a valid email address'): ValidationRule => 
    (value: string) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return value && !emailRegex.test(value) ? message : null;
    },

  minLength: (min: number, message?: string): ValidationRule => 
    (value: string) => {
      const msg = message || `Must be at least ${min} characters`;
      return value.length < min ? msg : null;
    },

  maxLength: (max: number, message?: string): ValidationRule => 
    (value: string) => {
      const msg = message || `Must be no more than ${max} characters`;
      return value.length > max ? msg : null;
    },

  password: (message = 'Password must be at least 8 characters with uppercase, lowercase, number and special character'): ValidationRule => 
    (value: string) => {
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
      return value && !passwordRegex.test(value) ? message : null;
    },

  confirmPassword: (originalPassword: string, message = 'Passwords do not match'): ValidationRule => 
    (value: string) => value !== originalPassword ? message : null,

  username: (message = 'Username must be 3-20 characters, letters, numbers, and underscores only'): ValidationRule => 
    (value: string) => {
      const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
      return value && !usernameRegex.test(value) ? message : null;
    },
};
