/**
 * Performance E2E Tests
 * Tests application performance under load and various conditions
 */

import { test, expect } from '@playwright/test';

test.describe('Performance Tests', () => {
  test('should load page within performance budget', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/');
    
    const loadTime = Date.now() - startTime;
    
    // Page should load within 2 seconds
    expect(loadTime).toBeLessThan(2000);
    
    // Check for performance metrics
    const metrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return {
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
        loadComplete: navigation.loadEventEnd - navigation.loadEventStart,
        firstContentfulPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0,
      };
    });
    
    expect(metrics.domContentLoaded).toBeLessThan(1000);
    expect(metrics.loadComplete).toBeLessThan(1500);
  });

  test('should handle large message lists efficiently', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    // Navigate to chat
    await page.click('[data-testid="user-list-item-testuser2"]');

    // Measure time to render message list
    const startTime = Date.now();
    
    // Wait for message list to be rendered
    await expect(page.locator('[data-testid="message-list"]')).toBeVisible();
    
    const renderTime = Date.now() - startTime;
    
    // Should render within 500ms
    expect(renderTime).toBeLessThan(500);
    
    // Check for virtual scrolling implementation
    const hasVirtualScrolling = await page.evaluate(() => {
      const messageList = document.querySelector('[data-testid="message-list"]');
      return messageList && messageList.children.length < 100; // If virtual scrolling, not all messages are rendered
    });
    
    expect(hasVirtualScrolling).toBe(true);
  });

  test('should handle concurrent WebSocket connections', async ({ browser }) => {
    const connections = [];
    const numConnections = 10;
    
    // Create multiple browser contexts
    for (let i = 0; i < numConnections; i++) {
      const context = await browser.newContext();
      const page = await context.newPage();
      
      // Login
      await page.goto('/login');
      await page.fill('[data-testid="email-input"]', `testuser${i + 1}@example.com`);
      await page.fill('[data-testid="password-input"]', 'testpassword123');
      await page.click('[data-testid="login-button"]');
      
      connections.push({ context, page });
    }
    
    // All connections should be established
    for (const { page } of connections) {
      await expect(page.locator('[data-testid="connection-status-connected"]')).toBeVisible({ timeout: 10000 });
    }
    
    // Send messages from all connections
    const startTime = Date.now();
    
    for (const { page } of connections) {
      await page.fill('[data-testid="message-input"]', `Message from user ${connections.indexOf(page) + 1}`);
      await page.click('[data-testid="send-button"]');
    }
    
    const sendTime = Date.now() - startTime;
    
    // All messages should be sent within 5 seconds
    expect(sendTime).toBeLessThan(5000);
    
    // Cleanup
    for (const { context } of connections) {
      await context.close();
    }
  });

  test('should handle rapid message sending', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    const startTime = Date.now();
    const numMessages = 50;
    
    // Send many messages rapidly
    for (let i = 0; i < numMessages; i++) {
      await page.fill('[data-testid="message-input"]', `Rapid message ${i}`);
      await page.click('[data-testid="send-button"]');
      
      // Small delay to prevent overwhelming the system
      await page.waitForTimeout(10);
    }
    
    const totalTime = Date.now() - startTime;
    
    // All messages should be sent within reasonable time
    expect(totalTime).toBeLessThan(10000);
    
    // Check that all messages are displayed
    await expect(page.locator('[data-testid="message-item"]')).toHaveCount(numMessages);
  });

  test('should handle file uploads efficiently', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Create a test file
    const testFileContent = 'A'.repeat(1024 * 1024); // 1MB file
    const testFile = new File([testFileContent], 'test-file.txt', { type: 'text/plain' });
    
    // Upload file
    const startTime = Date.now();
    
    await page.setInputFiles('[data-testid="file-input"]', [testFile]);
    
    // Wait for upload to complete
    await expect(page.locator('[data-testid="upload-progress-100"]')).toBeVisible({ timeout: 30000 });
    
    const uploadTime = Date.now() - startTime;
    
    // File upload should complete within 30 seconds
    expect(uploadTime).toBeLessThan(30000);
  });

  test('should handle memory efficiently with large datasets', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    // Get initial memory usage
    const initialMemory = await page.evaluate(() => {
      return (performance as any).memory?.usedJSHeapSize || 0;
    });

    // Perform many operations
    await page.click('[data-testid="user-list-item-testuser2"]');
    
    // Send many messages
    for (let i = 0; i < 100; i++) {
      await page.fill('[data-testid="message-input"]', `Memory test message ${i}`);
      await page.click('[data-testid="send-button"]');
      await page.waitForTimeout(10);
    }

    // Check final memory usage
    const finalMemory = await page.evaluate(() => {
      return (performance as any).memory?.usedJSHeapSize || 0;
    });

    const memoryIncrease = finalMemory - initialMemory;
    
    // Memory increase should be reasonable (less than 50MB)
    expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
  });

  test('should handle API response times within limits', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    
    const startTime = Date.now();
    await page.click('[data-testid="login-button"]');
    
    await expect(page).toHaveURL(/.*chat/);
    const responseTime = Date.now() - startTime;
    
    // Login should complete within 2 seconds
    expect(responseTime).toBeLessThan(2000);

    // Test message sending response time
    await page.click('[data-testid="user-list-item-testuser2"]');
    
    const messageStartTime = Date.now();
    await page.fill('[data-testid="message-input"]', 'Performance test message');
    await page.click('[data-testid="send-button"]');
    
    await expect(page.locator('text=Performance test message')).toBeVisible();
    const messageResponseTime = Date.now() - messageStartTime;
    
    // Message should be sent and received within 1 second
    expect(messageResponseTime).toBeLessThan(1000);
  });

  test('should handle network throttling gracefully', async ({ page }) => {
    // Simulate slow network
    await page.route('**/*', route => {
      setTimeout(() => route.continue(), 1000); // 1 second delay
    });

    // Login with throttled network
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    
    const startTime = Date.now();
    await page.click('[data-testid="login-button"]');
    
    await expect(page).toHaveURL(/.*chat/);
    const responseTime = Date.now() - startTime;
    
    // Should still work, even with slow network
    expect(responseTime).toBeLessThan(10000);
    
    // Should show loading indicators
    await expect(page.locator('[data-testid="loading-spinner"]')).toBeVisible();
  });

  test('should handle CPU throttling', async ({ page }) => {
    // Simulate CPU throttling by slowing down JavaScript execution
    await page.addInitScript(() => {
      const originalSetTimeout = window.setTimeout;
      window.setTimeout = (callback, delay) => {
        return originalSetTimeout(callback, delay * 2); // Double the delay
      };
    });

    // Login with throttled CPU
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    
    const startTime = Date.now();
    await page.click('[data-testid="login-button"]');
    
    await expect(page).toHaveURL(/.*chat/);
    const responseTime = Date.now() - startTime;
    
    // Should still work, even with throttled CPU
    expect(responseTime).toBeLessThan(15000);
  });

  test('should handle concurrent user interactions', async ({ browser }) => {
    const numUsers = 5;
    const contexts = [];
    
    // Create multiple users
    for (let i = 0; i < numUsers; i++) {
      const context = await browser.newContext();
      const page = await context.newPage();
      
      await page.goto('/login');
      await page.fill('[data-testid="email-input"]', `testuser${i + 1}@example.com`);
      await page.fill('[data-testid="password-input"]', 'testpassword123');
      await page.click('[data-testid="login-button"]');
      
      contexts.push({ context, page });
    }
    
    const startTime = Date.now();
    
    // All users interact simultaneously
    const promises = contexts.map(async ({ page }, index) => {
      await page.click('[data-testid="user-list-item-testuser2"]');
      await page.fill('[data-testid="message-input"]', `Concurrent message from user ${index + 1}`);
      await page.click('[data-testid="send-button"]');
    });
    
    await Promise.all(promises);
    
    const totalTime = Date.now() - startTime;
    
    // All interactions should complete within 10 seconds
    expect(totalTime).toBeLessThan(10000);
    
    // Cleanup
    for (const { context } of contexts) {
      await context.close();
    }
  });

  test('should maintain performance with long-running sessions', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);

    await page.click('[data-testid="user-list-item-testuser2"]');

    // Simulate long-running session with many operations
    for (let session = 0; session < 10; session++) {
      // Send multiple messages
      for (let i = 0; i < 10; i++) {
        await page.fill('[data-testid="message-input"]', `Session ${session} message ${i}`);
        await page.click('[data-testid="send-button"]');
        await page.waitForTimeout(100);
      }
      
      // Navigate around
      await page.click('[data-testid="settings-button"]');
      await page.click('[data-testid="back-to-chat-button"]');
      
      // Check memory usage periodically
      if (session % 3 === 0) {
        const memory = await page.evaluate(() => {
          return (performance as any).memory?.usedJSHeapSize || 0;
        });
        
        // Memory usage should not grow excessively
        expect(memory).toBeLessThan(100 * 1024 * 1024); // 100MB limit
      }
    }
  });
});
