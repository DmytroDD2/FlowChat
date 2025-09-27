/**
 * Email validation regex pattern
 */
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
 * Password strength requirements
 */
export interface PasswordStrength {
  minLength: number;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
  score: number;
}

/**
 * Validation error interface
 */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Validates email format
 * @param email - Email to validate
 * @returns True if email is valid
 */
export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

/**
 * Validates password strength
 * @param password - Password to validate
 * @returns Password strength object
 */
export function validatePasswordStrength(password: string): PasswordStrength {
  const minLength = 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  
  const score = [
    password.length >= minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecialChar,
  ].filter(Boolean).length;

  return {
    minLength: password.length >= minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecialChar,
    score,
  };
}

/**
 * Validates required field
 * @param value - Value to validate
 * @param fieldName - Name of the field for error message
 * @returns Validation error or null
 */
export function validateRequired(
  value: string | undefined | null,
  fieldName: string,
): ValidationError | null {
  if (!value || value.trim() === '') {
    return {
      field: fieldName,
      message: `${fieldName} is required`,
    };
  }
  return null;
}

/**
 * Validates minimum length
 * @param value - Value to validate
 * @param minLength - Minimum required length
 * @param fieldName - Name of the field for error message
 * @returns Validation error or null
 */
export function validateMinLength(
  value: string,
  minLength: number,
  fieldName: string,
): ValidationError | null {
  if (value.length < minLength) {
    return {
      field: fieldName,
      message: `${fieldName} must be at least ${minLength} characters`,
    };
  }
  return null;
}

/**
 * Validates maximum length
 * @param value - Value to validate
 * @param maxLength - Maximum allowed length
 * @param fieldName - Name of the field for error message
 * @returns Validation error or null
 */
export function validateMaxLength(
  value: string,
  maxLength: number,
  fieldName: string,
): ValidationError | null {
  if (value.length > maxLength) {
    return {
      field: fieldName,
      message: `${fieldName} must be no more than ${maxLength} characters`,
    };
  }
  return null;
}

/**
 * Validates password confirmation
 * @param password - Original password
 * @param confirmPassword - Confirmation password
 * @returns Validation error or null
 */
export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string,
): ValidationError | null {
  if (password !== confirmPassword) {
    return {
      field: 'confirmPassword',
      message: 'Passwords do not match',
    };
  }
  return null;
}

/**
 * Validates username format
 * @param username - Username to validate
 * @returns Validation error or null
 */
export function validateUsername(username: string): ValidationError | null {
  const usernameRegex = /^[a-zA-Z0-9_-]{3,20}$/;
  if (!usernameRegex.test(username)) {
    return {
      field: 'username',
      message: 'Username must be 3-20 characters and contain only letters, numbers, underscores, and hyphens',
    };
  }
  return null;
}

/**
 * Validates form data
 * @param data - Form data object
 * @param rules - Validation rules
 * @returns Array of validation errors
 */
export function validateForm(
  data: Record<string, any>,
  rules: Record<string, Array<(value: any) => ValidationError | null>>,
): ValidationError[] {
  const errors: ValidationError[] = [];

  Object.entries(rules).forEach(([field, validators]) => {
    const value = data[field];
    validators.forEach((validator) => {
      const error = validator(value);
      if (error) {
        errors.push(error);
      }
    });
  });

  return errors;
}
