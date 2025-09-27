/**
 * Messaging E2E Tests
 * Tests complete messaging workflow including real-time features
 */

import { test, expect } from '@playwright/test';

test.describe('Messaging Workflow', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page.fill('[data-testid="password-input"]', 'testpassword123');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL(/.*chat/);
  });

  test('should send and receive messages in real-time', async ({ browser }) => {
    // Create two browser contexts for two users
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    // Login user 1
    await page1.goto('/login');
    await page1.fill('[data-testid="email-input"]', 'testuser1@example.com');
    await page1.fill('[data-testid="password-input"]', 'testpassword123');
    await page1.click('[data-testid="login-button"]');
    await expect(page1).toHaveURL(/.*chat/);

    // Login user 2
    await page2.goto('/login');
    await page2.fill('[data-testid="email-input"]', 'testuser2@example.com');
    await page2.fill('[data-testid="password-input"]', 'testpassword123');
    await page2.click('[data-testid="login-button"]');
    await expect(page2).toHaveURL(/.*chat/);

    // Select each other as chat partners
    await page1.click('[data-testid="user-list-item-testuser2"]');
    await page2.click('[data-testid="user-list-item-testuser1"]');

    // User 1 sends a message
    await page1.fill('[data-testid="message-input"]', 'Hello from user 1!');
    await page1.click('[data-testid="send-button"]');

    // User 2 should receive the message
    await expect(page2.locator('text=Hello from user 1!')).toBeVisible();

    // User 2 replies
    await page2.fill('[data-testid="message-input"]', 'Hello back from user 2!');
    await page2.click('[data-testid="send-button"]');

    // User 1 should receive the reply
    await expect(page1.locator('text=Hello back from user 2!')).toBeVisible();

    await context1.close();
    await context2.close();
  });

  test('should show typing indicators', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    // Login both users (simplified)
    await page1.goto('/chat');
    await page2.goto('/chat');

    // Select each other as chat partners
    await page1.click('[data-testid="user-list-item-testuser2"]');
    await page2.click('[data-testid="user-list-item-testuser1"]');

    // User 1 starts typing
    await page1.fill('[data-testid="message-input"]', 'Typing a message...');

    // User 2 should see typing indicator
    await expect(page2.locator('[data-testid="typing-indicator-testuser1"]')).toBeVisible();

    // User 1 stops typing (sends message)
    await page1.click('[data-testid="send-button"]');

    // Typing indicator should disappear
    await expect(page2.locator('[data-testid="typing-indicator-testuser1"]')).not.toBeVisible();

    await context1.close();
    await context2.close();
  });

  test('should edit messages', async ({ page }) => {
    // Send a message first
    await page.fill('[data-testid="message-input"]', 'Original message');
    await page.click('[data-testid="send-button"]');

    // Wait for message to appear
    await expect(page.locator('text=Original message')).toBeVisible();

    // Click edit button on the message
    await page.hover('[data-testid="message-item"]');
    await page.click('[data-testid="edit-message-button"]');

    // Edit the message
    await page.fill('[data-testid="message-edit-input"]', 'Edited message');
    await page.click('[data-testid="save-edit-button"]');

    // Should show edited message
    await expect(page.locator('text=Edited message')).toBeVisible();
    await expect(page.locator('text=Original message')).not.toBeVisible();
  });

  test('should delete messages', async ({ page }) => {
    // Send a message first
    await page.fill('[data-testid="message-input"]', 'Message to delete');
    await page.click('[data-testid="send-button"]');

    // Wait for message to appear
    await expect(page.locator('text=Message to delete')).toBeVisible();

    // Click delete button on the message
    await page.hover('[data-testid="message-item"]');
    await page.click('[data-testid="delete-message-button"]');

    // Confirm deletion
    await page.click('[data-testid="confirm-delete-button"]');

    // Message should be removed
    await expect(page.locator('text=Message to delete')).not.toBeVisible();
  });

  test('should load message history with pagination', async ({ page }) => {
    // Navigate to chat with another user
    await page.click('[data-testid="user-list-item-testuser2"]');

    // Should show existing messages
    await expect(page.locator('[data-testid="message-list"]')).toBeVisible();

    // Scroll up to load more messages
    await page.locator('[data-testid="message-list"]').hover();
    await page.mouse.wheel(0, -1000);

    // Should show load more button or automatically load more
    await expect(page.locator('[data-testid="load-more-messages"]')).toBeVisible();
  });

  test('should search messages', async ({ page }) => {
    // Send some test messages
    await page.fill('[data-testid="message-input"]', 'First test message');
    await page.click('[data-testid="send-button"]');
    
    await page.fill('[data-testid="message-input"]', 'Second test message');
    await page.click('[data-testid="send-button"]');

    // Open search
    await page.click('[data-testid="search-messages-button"]');

    // Search for messages
    await page.fill('[data-testid="search-input"]', 'test');
    await page.click('[data-testid="search-submit"]');

    // Should show search results
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    await expect(page.locator('text=First test message')).toBeVisible();
    await expect(page.locator('text=Second test message')).toBeVisible();
  });

  test('should handle message delivery status', async ({ page }) => {
    // Send a message
    await page.fill('[data-testid="message-input"]', 'Test delivery status');
    await page.click('[data-testid="send-button"]');

    // Should show sent status initially
    await expect(page.locator('[data-testid="message-status-sent"]')).toBeVisible();

    // Wait for delivery confirmation
    await expect(page.locator('[data-testid="message-status-delivered"]')).toBeVisible({ timeout: 5000 });
  });

  test('should handle offline message queuing', async ({ page }) => {
    // Disconnect from network
    await page.context().setOffline(true);

    // Try to send a message
    await page.fill('[data-testid="message-input"]', 'Offline message');
    await page.click('[data-testid="send-button"]');

    // Should show queued status
    await expect(page.locator('[data-testid="message-status-queued"]')).toBeVisible();

    // Reconnect to network
    await page.context().setOffline(false);

    // Message should be sent
    await expect(page.locator('[data-testid="message-status-sent"]')).toBeVisible({ timeout: 10000 });
  });

  test('should show online/offline status', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    // Login both users
    await page1.goto('/chat');
    await page2.goto('/chat');

    // User 2 should see user 1 as online
    await expect(page2.locator('[data-testid="user-status-testuser1-online"]')).toBeVisible();

    // User 1 closes browser (goes offline)
    await context1.close();

    // User 2 should see user 1 as offline
    await expect(page2.locator('[data-testid="user-status-testuser1-offline"]')).toBeVisible({ timeout: 10000 });

    await context2.close();
  });

  test('should handle WebSocket connection errors gracefully', async ({ page }) => {
    // Intercept WebSocket connection and make it fail
    await page.route('**/ws/**', route => {
      route.fulfill({
        status: 500,
      });
    });

    // Should show connection error
    await expect(page.locator('[data-testid="connection-error"]')).toBeVisible();

    // Should attempt to reconnect
    await expect(page.locator('[data-testid="reconnecting"]')).toBeVisible();
  });

  test('should handle large message content', async ({ page }) => {
    // Create a very long message
    const longMessage = 'A'.repeat(10000);
    
    await page.fill('[data-testid="message-input"]', longMessage);
    await page.click('[data-testid="send-button"]');

    // Should handle the message successfully
    await expect(page.locator(`text=${longMessage.substring(0, 100)}...`)).toBeVisible();
  });

  test('should handle emoji in messages', async ({ page }) => {
    // Send message with emoji
    await page.fill('[data-testid="message-input"]', 'Hello! 👋 How are you? 😊');
    await page.click('[data-testid="send-button"]');

    // Should display emoji correctly
    await expect(page.locator('text=Hello! 👋 How are you? 😊')).toBeVisible();
  });

  test('should handle special characters in messages', async ({ page }) => {
    // Send message with special characters
    const specialMessage = 'Special chars: @#$%^&*()_+-=[]{}|;:,.<>?';
    
    await page.fill('[data-testid="message-input"]', specialMessage);
    await page.click('[data-testid="send-button"]');

    // Should display special characters correctly
    await expect(page.locator(`text=${specialMessage}`)).toBeVisible();
  });
});
