import { describe, it, expect } from 'vitest';
import {
  isValidEmail,
  validatePasswordStrength,
  validateRequired,
  validateMinLength,
  validateMaxLength,
  validatePasswordConfirmation,
  validateUsername,
  validateForm,
} from '../../utils/validation';

describe('validation utilities', () => {
  describe('isValidEmail', () => {
    it('should validate correct email addresses', () => {
      expect(isValidEmail('test@example.com')).toBe(true);
      expect(isValidEmail('user.name@domain.co.uk')).toBe(true);
      expect(isValidEmail('user+tag@example.org')).toBe(true);
    });

    it('should reject invalid email addresses', () => {
      expect(isValidEmail('invalid-email')).toBe(false);
      expect(isValidEmail('@example.com')).toBe(false);
      expect(isValidEmail('test@')).toBe(false);
      expect(isValidEmail('')).toBe(false);
    });
  });

  describe('validatePasswordStrength', () => {
    it('should validate strong passwords', () => {
      const result = validatePasswordStrength('StrongPass123!');
      expect(result.minLength).toBe(true);
      expect(result.hasUppercase).toBe(true);
      expect(result.hasLowercase).toBe(true);
      expect(result.hasNumber).toBe(true);
      expect(result.hasSpecialChar).toBe(true);
      expect(result.score).toBe(5);
    });

    it('should validate weak passwords', () => {
      const result = validatePasswordStrength('weak');
      expect(result.minLength).toBe(false);
      expect(result.hasUppercase).toBe(false);
      expect(result.hasLowercase).toBe(true);
      expect(result.hasNumber).toBe(false);
      expect(result.hasSpecialChar).toBe(false);
      expect(result.score).toBe(1);
    });
  });

  describe('validateRequired', () => {
    it('should validate required fields', () => {
      expect(validateRequired('value', 'field')).toBeNull();
      expect(validateRequired('', 'field')).toEqual({
        field: 'field',
        message: 'field is required',
      });
      expect(validateRequired(undefined, 'field')).toEqual({
        field: 'field',
        message: 'field is required',
      });
    });
  });

  describe('validateMinLength', () => {
    it('should validate minimum length', () => {
      expect(validateMinLength('hello', 3, 'field')).toBeNull();
      expect(validateMinLength('hi', 3, 'field')).toEqual({
        field: 'field',
        message: 'field must be at least 3 characters',
      });
    });
  });

  describe('validateMaxLength', () => {
    it('should validate maximum length', () => {
      expect(validateMaxLength('hello', 10, 'field')).toBeNull();
      expect(validateMaxLength('hello world', 5, 'field')).toEqual({
        field: 'field',
        message: 'field must be no more than 5 characters',
      });
    });
  });

  describe('validatePasswordConfirmation', () => {
    it('should validate password confirmation', () => {
      expect(validatePasswordConfirmation('password', 'password')).toBeNull();
      expect(validatePasswordConfirmation('password', 'different')).toEqual({
        field: 'confirmPassword',
        message: 'Passwords do not match',
      });
    });
  });

  describe('validateUsername', () => {
    it('should validate usernames', () => {
      expect(validateUsername('validuser')).toBeNull();
      expect(validateUsername('user123')).toBeNull();
      expect(validateUsername('user_name')).toBeNull();
      expect(validateUsername('user-name')).toBeNull();
    });

    it('should reject invalid usernames', () => {
      expect(validateUsername('ab')).toEqual({
        field: 'username',
        message: 'Username must be 3-20 characters and contain only letters, numbers, underscores, and hyphens',
      });
      expect(validateUsername('user@name')).toEqual({
        field: 'username',
        message: 'Username must be 3-20 characters and contain only letters, numbers, underscores, and hyphens',
      });
    });
  });

  describe('validateForm', () => {
    it('should validate form data', () => {
      const data = { name: 'John', email: 'invalid-email' };
      const rules = {
        name: [validateRequired],
        email: [validateRequired, (value: string) => 
          !isValidEmail(value) ? { field: 'email', message: 'Invalid email' } : null
        ],
      };

      const errors = validateForm(data, rules);
      expect(errors).toHaveLength(1);
      expect(errors[0].field).toBe('email');
    });
  });
});
