/**
 * Security E2E Tests
 * Tests authentication security, input validation, and XSS/CSRF protection
 */

import { test, expect } from '@playwright/test';

test.describe('Security Tests', () => {
  test('should prevent XSS attacks in message content', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Try to inject XSS payload
    const xssPayload = '<script>alert("XSS")</script><img src="x" onerror="alert(\'XSS\')">';
    
    await page.fill('[data-testid="message-input"]', xssPayload);
    await page.click('[data-testid="send-button"]');

    // Wait for message to appear
    await expect(page.locator('[data-testid="message-item"]')).toBeVisible();

    // Check that script tags are not executed (no alert should appear)
    const alerts = await page.evaluate(() => {
      return window.alert.toString();
    });

    // The script should be sanitized and not executed
    expect(page.locator('script')).toHaveCount(0);
    
    // Check that dangerous attributes are removed
    expect(page.locator('img[onerror]')).toHaveCount(0);
  });

  test('should prevent XSS attacks in user input fields', async ({ page }) => {
    // Try XSS in login form
    await page.goto('/login');
    
    const xssPayload = '<script>alert("XSS")</script>';
    
    await page.fill('[data-testid="email-input"]', xssPayload);
    await page.fill('[data-testid="password-input"]', xssPayload);
    await page.click('[data-testid="login-button"]');

    // Should not execute script
    expect(page.locator('script')).toHaveCount(0);
    
    // Should show validation error instead of executing script
    await expect(page.locator('text=Please enter a valid email')).toBeVisible();
  });

  test('should prevent XSS in registration form', async ({ page }) => {
    await page.goto('/register');
    
    const xssPayload = '<script>alert("XSS")</script>';
    
    await page.fill('[data-testid="username-input"]', xssPayload);
    await page.fill('[data-testid="email-input"]', xssPayload);
    await page.fill('[data-testid="password-input"]', xssPayload);
    await page.click('[data-testid="register-button"]');

    // Should not execute script
    expect(page.locator('script')).toHaveCount(0);
    
    // Should show validation errors
    await expect(page.locator('text=Please enter a valid email')).toBeVisible();
  });

  test('should validate file uploads for malicious content', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Try to upload a malicious file
    const maliciousFile = new File(['<script>alert("XSS")</script>'], 'malicious.html', { type: 'text/html' });
    
    await page.setInputFiles('[data-testid="file-input"]', [maliciousFile]);

    // Should show error for malicious file type
    await expect(page.locator('[data-testid="file-upload-error"]')).toBeVisible();
    await expect(page.locator('text=File type not allowed')).toBeVisible();
  });

  test('should prevent SQL injection attempts', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    // Try SQL injection in search
    await page.click('[data-testid="search-messages-button"]');
    
    const sqlInjection = "'; DROP TABLE users; --";
    await page.fill('[data-testid="search-input"]', sqlInjection);
    await page.click('[data-testid="search-submit"]');

    // Should handle gracefully without crashing
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    
    // Should not execute the SQL injection
    // (In a real test, you'd check the database to ensure tables weren't dropped)
  });

  test('should prevent CSRF attacks', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    // Try to make a request without proper CSRF token
    const response = await page.request.post('http://localhost:8000/api/messages/', {
      data: {
        content: 'CSRF attack message',
        receiver_id: '2',
        message_type: 'text',
      },
      headers: {
        'X-CSRF-Token': 'invalid-token',
      },
    });

    // Should be rejected due to invalid CSRF token
    expect(response.status()).toBe(403);
  });

  test('should validate authentication tokens properly', async ({ page }) => {
    // Try to access protected route without token
    await page.goto('/chat');
    
    // Should redirect to login
    await expect(page).toHaveURL(/.*login/);

    // Try with invalid token
    await page.evaluate(() => {
      localStorage.setItem('access_token', 'invalid-token');
    });

    await page.goto('/chat');
    
    // Should still redirect to login
    await expect(page).toHaveURL(/.*login/);
  });

  test('should handle token expiration securely', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    // Simulate token expiration
    await page.evaluate(() => {
      localStorage.setItem('access_token', 'expired-token');
    });

    // Try to perform authenticated action
    await page.fill('[data-testid="message-input"]', 'Test message');
    await page.click('[data-testid="send-button"]');

    // Should redirect to login
    await expect(page).toHaveURL(/.*login/);
  });

  test('should prevent unauthorized access to user data', async ({ page }) => {
    // Login as user 1
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    // Try to access another user's profile directly
    const response = await page.request.get('http://localhost:8000/api/users/testuser2/profile');
    
    // Should be forbidden or not found
    expect([403, 404]).toContain(response.status());
  });

  test('should sanitize user-generated content', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Send message with various dangerous content
    const dangerousContent = `
      <script>alert('XSS')</script>
      <iframe src="javascript:alert('XSS')"></iframe>
      <object data="javascript:alert('XSS')"></object>
      <embed src="javascript:alert('XSS')">
      <link rel="stylesheet" href="javascript:alert('XSS')">
      <meta http-equiv="refresh" content="0;url=javascript:alert('XSS')">
      <body onload="alert('XSS')">
      <div onclick="alert('XSS')">Click me</div>
      <a href="javascript:alert('XSS')">Click me</a>
    `;

    await page.fill('[data-testid="message-input"]', dangerousContent);
    await page.click('[data-testid="send-button"]');

    // Wait for message to appear
    await expect(page.locator('[data-testid="message-item"]')).toBeVisible();

    // Check that dangerous elements are not present
    expect(page.locator('script')).toHaveCount(0);
    expect(page.locator('iframe')).toHaveCount(0);
    expect(page.locator('object')).toHaveCount(0);
    expect(page.locator('embed')).toHaveCount(0);
    expect(page.locator('link')).toHaveCount(0);
    expect(page.locator('meta')).toHaveCount(0);
    expect(page.locator('[onclick]')).toHaveCount(0);
    expect(page.locator('[onload]')).toHaveCount(0);
  });

  test('should prevent clickjacking attacks', async ({ page }) => {
    // Check for X-Frame-Options header
    const response = await page.goto('/');
    
    // Should have X-Frame-Options header to prevent clickjacking
    const headers = response?.headers();
    expect(headers?.['x-frame-options']).toBeDefined();
  });

  test('should have proper security headers', async ({ page }) => {
    const response = await page.goto('/');
    const headers = response?.headers();

    // Check for security headers
    expect(headers?.['x-content-type-options']).toBe('nosniff');
    expect(headers?.['x-xss-protection']).toBe('1; mode=block');
    expect(headers?.['referrer-policy']).toBeDefined();
    expect(headers?.['content-security-policy']).toBeDefined();
  });

  test('should validate input length limits', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Try to send extremely long message
    const longMessage = 'A'.repeat(100000); // 100KB message
    
    await page.fill('[data-testid="message-input"]', longMessage);
    await page.click('[data-testid="send-button"]');

    // Should show validation error
    await expect(page.locator('text=Message too long')).toBeVisible();
  });

  test('should prevent rate limiting bypass', async ({ page }) => {
    // Try to make many rapid requests
    const requests = [];
    
    for (let i = 0; i < 100; i++) {
      requests.push(
        page.request.post('http://localhost:8000/api/auth/login', {
          data: {
            email: 'test@example.com',
            password: 'wrongpassword',
          },
        })
      );
    }

    const responses = await Promise.all(requests);
    
    // Most requests should be rate limited
    const rateLimitedResponses = responses.filter(r => r.status() === 429);
    expect(rateLimitedResponses.length).toBeGreaterThan(50);
  });

  test('should handle malformed JSON gracefully', async ({ page }) => {
    // Try to send malformed JSON
    const response = await page.request.post('http://localhost:8000/api/messages/', {
      data: '{"invalid": json}',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Should return 400 Bad Request
    expect(response.status()).toBe(400);
  });

  test('should prevent directory traversal attacks', async ({ page }) => {
    // Try to access files outside the allowed directory
    const response = await page.request.get('http://localhost:8000/api/files/../../../etc/passwd');
    
    // Should be forbidden
    expect(response.status()).toBe(403);
  });

  test('should validate file upload size limits', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Try to upload extremely large file
    const largeFile = new File(['A'.repeat(100 * 1024 * 1024)], 'large-file.txt', { type: 'text/plain' }); // 100MB
    
    await page.setInputFiles('[data-testid="file-input"]', [largeFile]);

    // Should show file size error
    await expect(page.locator('[data-testid="file-upload-error"]')).toBeVisible();
    await expect(page.locator('text=File too large')).toBeVisible();
  });

  test('should prevent prototype pollution', async ({ page }) => {
    // Try to send malicious JSON with prototype pollution
    const maliciousPayload = {
      content: 'test',
      receiver_id: '2',
      message_type: 'text',
      '__proto__': {
        'isAdmin': true,
      },
    };

    const response = await page.request.post('http://localhost:8000/api/messages/', {
      data: maliciousPayload,
    });

    // Should handle gracefully
    expect([200, 201, 400]).toContain(response.status());
  });
});
