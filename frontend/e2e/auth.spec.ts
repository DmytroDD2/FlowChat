/**
 * Authentication E2E Tests
 * Tests complete user registration and login flows
 */

import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should register a new user successfully', async ({ page }) => {
    // Navigate to registration page
    await page.click('text=Sign Up');
    await expect(page).toHaveURL(/.*register/);

    // Fill registration form
    await page.fill('[data-testid="username-input"]', 'e2etestuser');
    await page.fill('[data-testid="email-input"]', 'e2etest@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.fill('[data-testid="confirm-password-input"]', 'testpassword123');

    // Submit form
    await page.click('[data-testid="register-button"]');

    // Should redirect to chat page after successful registration
    await expect(page).toHaveURL(/.*chat/);
    
    // Should show success message
    await expect(page.locator('text=Registration successful')).toBeVisible();
  });

  test('should login with existing user successfully', async ({ page }) => {
    // Navigate to login page
    await page.click('text=Sign In');
    await expect(page).toHaveURL(/.*login/);

    // Fill login form
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');

    // Submit form
    await page.click('[data-testid="login-button"]');

    // Should redirect to chat page after successful login
    await expect(page).toHaveURL(/.*chat/);
    
    // Should show user is logged in
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
  });

  test('should show validation errors for invalid input', async ({ page }) => {
    // Navigate to registration page
    await page.click('text=Sign Up');
    await expect(page).toHaveURL(/.*register/);

    // Try to submit form with invalid data
    await page.fill('[data-testid="email-input"]', 'invalid-email');
    await page.fill('[data-testid="password-input"]', '123'); // Too short
    await page.fill('[data-testid="confirm-password-input"]', '456'); // Mismatch

    await page.click('[data-testid="register-button"]');

    // Should show validation errors
    await expect(page.locator('text=Please enter a valid email')).toBeVisible();
    await expect(page.locator('text=Password must be at least 8 characters')).toBeVisible();
    await expect(page.locator('text=Passwords do not match')).toBeVisible();
  });

  test('should handle login errors gracefully', async ({ page }) => {
    // Navigate to login page
    await page.click('text=Sign In');
    await expect(page).toHaveURL(/.*login/);

    // Try to login with invalid credentials
    await page.fill('[data-testid="email-input"]', 'nonexistent@example.com');
    await page.fill('[data-testid="password-input"]', 'wrongpassword');

    await page.click('[data-testid="login-button"]');

    // Should show error message
    await expect(page.locator('text=Invalid credentials')).toBeVisible();
    
    // Should stay on login page
    await expect(page).toHaveURL(/.*login/);
  });

  test('should redirect to login when accessing protected route', async ({ page }) => {
    // Try to access chat page without being logged in
    await page.goto('/chat');

    // Should redirect to login page
    await expect(page).toHaveURL(/.*login/);
  });

  test('should logout successfully', async ({ page }) => {
    // First login
    await page.click('text=Sign In');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');

    // Wait for login to complete
    await expect(page).toHaveURL(/.*chat/);

    // Click logout
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="logout-button"]');

    // Should redirect to home page
    await expect(page).toHaveURL('/');
    
    // Should not show user menu
    await expect(page.locator('[data-testid="user-menu"]')).not.toBeVisible();
  });

  test('should persist login state across page refreshes', async ({ page }) => {
    // Login
    await page.click('text=Sign In');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');

    // Wait for login to complete
    await expect(page).toHaveURL(/.*chat/);

    // Refresh page
    await page.reload();

    // Should still be logged in
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
    await expect(page).toHaveURL(/.*chat/);
  });

  test('should handle network errors during login', async ({ page }) => {
    // Intercept login request and return error
    await page.route('**/api/auth/login', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Internal server error' }),
      });
    });

    await page.click('text=Sign In');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');

    // Should show network error message
    await expect(page.locator('text=Network error')).toBeVisible();
  });

  test('should handle token expiration', async ({ page }) => {
    // Login first
    await page.click('text=Sign In');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');

    await expect(page).toHaveURL(/.*chat/);

    // Simulate token expiration by modifying localStorage
    await page.evaluate(() => {
      localStorage.setItem('access_token', 'expired-token');
    });

    // Try to perform an action that requires authentication
    await page.click('[data-testid="send-message-button"]');

    // Should redirect to login page
    await expect(page).toHaveURL(/.*login/);
  });
});
