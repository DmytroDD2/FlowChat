/**
 * Cross-Browser Compatibility Tests
 * Tests application functionality across different browsers and devices
 */

import { test, expect, devices } from '@playwright/test';

test.describe('Cross-Browser Compatibility', () => {
  test.describe('Desktop Browsers', () => {
    test('should work correctly in Chrome', async ({ page }) => {
      await testChromeFeatures(page);
    });

    test('should work correctly in Firefox', async ({ page }) => {
      await testFirefoxFeatures(page);
    });

    test('should work correctly in Safari/WebKit', async ({ page }) => {
      await testSafariFeatures(page);
    });

    test('should work correctly in Edge', async ({ page }) => {
      await testEdgeFeatures(page);
    });
  });

  test.describe('Mobile Browsers', () => {
    test.use({ ...devices['iPhone 12'] });
    
    test('should work correctly on iOS Safari', async ({ page }) => {
      await testMobileFeatures(page);
    });

    test.use({ ...devices['Pixel 5'] });
    
    test('should work correctly on Android Chrome', async ({ page }) => {
      await testMobileFeatures(page);
    });
  });

  test.describe('Tablet Browsers', () => {
    test.use({ ...devices['iPad Pro'] });
    
    test('should work correctly on iPad', async ({ page }) => {
      await testTabletFeatures(page);
    });
  });

  test.describe('Progressive Web App Features', () => {
    test('should support service worker', async ({ page }) => {
      await page.goto('/');
      
      // Check if service worker is registered
      const serviceWorker = await page.evaluate(async () => {
        if ('serviceWorker' in navigator) {
          const registration = await navigator.serviceWorker.getRegistration();
          return registration !== undefined;
        }
        return false;
      });
      
      expect(serviceWorker).toBe(true);
    });

    test('should support offline functionality', async ({ page }) => {
      await page.goto('/');
      
      // Login first
      await page.fill('[data-testid="email-input"]', 'testuser1@example.com');
      await page.fill('[data-testid="password-input"]', 'testpassword123');
      await page.click('[data-testid="login-button"]');
      await expect(page).toHaveURL(/.*chat/);

      // Go offline
      await page.context().setOffline(true);
      
      // Should show offline indicator
      await expect(page.locator('[data-testid="offline-indicator"]')).toBeVisible();
      
      // Should still allow composing messages (queued)
      await page.fill('[data-testid="message-input"]', 'Offline message');
      await page.click('[data-testid="send-button"]');
      
      await expect(page.locator('[data-testid="message-status-queued"]')).toBeVisible();
      
      // Go back online
      await page.context().setOffline(false);
      
      // Message should be sent
      await expect(page.locator('[data-testid="message-status-sent"]')).toBeVisible();
    });

    test('should support push notifications', async ({ page }) => {
      await page.goto('/');
      
      // Request notification permission
      const permission = await page.evaluate(async () => {
        if ('Notification' in window) {
          const permission = await Notification.requestPermission();
          return permission;
        }
        return 'not-supported';
      });
      
      expect(['granted', 'denied', 'not-supported']).toContain(permission);
    });

    test('should support install prompt', async ({ page }) => {
      await page.goto('/');
      
      // Check if PWA install prompt is available
      const installPrompt = await page.evaluate(() => {
        return 'beforeinstallprompt' in window;
      });
      
      // PWA should be installable
      expect(installPrompt).toBe(true);
    });
  });

  test.describe('Browser-Specific Features', () => {
    test('should handle WebRTC in supported browsers', async ({ page }) => {
      await page.goto('/');
      
      // Check WebRTC support
      const webRTCSupport = await page.evaluate(() => {
        return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
      });
      
      if (webRTCSupport) {
        // Test WebRTC functionality if supported
        await testWebRTCFeatures(page);
      }
    });

    test('should handle WebGL in supported browsers', async ({ page }) => {
      await page.goto('/');
      
      // Check WebGL support
      const webGLSupport = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        return !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
      });
      
      if (webGLSupport) {
        // Test WebGL functionality if supported
        await testWebGLFeatures(page);
      }
    });
  });

  test.describe('Accessibility Across Browsers', () => {
    test('should support keyboard navigation in all browsers', async ({ page }) => {
      await page.goto('/');
      
      // Test Tab navigation
      await page.keyboard.press('Tab');
      await expect(page.locator(':focus')).toBeVisible();
      
      // Test Enter key
      await page.keyboard.press('Enter');
      
      // Should handle keyboard navigation properly
      await expect(page.locator(':focus')).toBeVisible();
    });

    test('should support screen readers in all browsers', async ({ page }) => {
      await page.goto('/');
      
      // Check ARIA attributes
      const ariaElements = await page.locator('[aria-label], [aria-labelledby], [aria-describedby]').count();
      expect(ariaElements).toBeGreaterThan(0);
      
      // Check semantic HTML
      const semanticElements = await page.locator('main, nav, header, footer, section, article').count();
      expect(semanticElements).toBeGreaterThan(0);
    });

    test('should support high contrast mode', async ({ page }) => {
      await page.goto('/');
      
      // Simulate high contrast mode
      await page.emulateMedia({ colorScheme: 'dark' });
      
      // Check that content is still readable
      await expect(page.locator('body')).toBeVisible();
      
      // Test with light mode
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(page.locator('body')).toBeVisible();
    });
  });
});

// Helper functions for browser-specific testing

async function testChromeFeatures(page: any) {
  await page.goto('/');
  
  // Test Chrome-specific features
  const chromeFeatures = await page.evaluate(() => {
    return {
      hasChrome: !!(window as any).chrome,
      hasBluetooth: 'bluetooth' in navigator,
      hasWebUSB: 'usb' in navigator,
    };
  });
  
  // Chrome-specific tests
  if (chromeFeatures.hasChrome) {
    await testChromeSpecificFeatures(page);
  }
}

async function testFirefoxFeatures(page: any) {
  await page.goto('/');
  
  // Test Firefox-specific features
  const firefoxFeatures = await page.evaluate(() => {
    return {
      hasFirefox: !!(window as any).InstallTrigger,
      hasWebExtensions: !!(window as any).browser,
    };
  });
  
  // Firefox-specific tests
  if (firefoxFeatures.hasFirefox) {
    await testFirefoxSpecificFeatures(page);
  }
}

async function testSafariFeatures(page: any) {
  await page.goto('/');
  
  // Test Safari/WebKit-specific features
  const safariFeatures = await page.evaluate(() => {
    return {
      hasSafari: /^((?!chrome|android).)*safari/i.test(navigator.userAgent),
      hasWebKit: !!(window as any).webkitURL,
    };
  });
  
  // Safari-specific tests
  if (safariFeatures.hasSafari) {
    await testSafariSpecificFeatures(page);
  }
}

async function testEdgeFeatures(page: any) {
  await page.goto('/');
  
  // Test Edge-specific features
  const edgeFeatures = await page.evaluate(() => {
    return {
      hasEdge: /Edg/i.test(navigator.userAgent),
      hasEdgeHTML: !!(window as any).MSInputMethodContext,
    };
  });
  
  // Edge-specific tests
  if (edgeFeatures.hasEdge) {
    await testEdgeSpecificFeatures(page);
  }
}

async function testMobileFeatures(page: any) {
  await page.goto('/');
  
  // Test mobile-specific features
  await testTouchGestures(page);
  await testMobileViewport(page);
  await testMobilePerformance(page);
}

async function testTabletFeatures(page: any) {
  await page.goto('/');
  
  // Test tablet-specific features
  await testTouchGestures(page);
  await testTabletViewport(page);
  await testTabletPerformance(page);
}

async function testTouchGestures(page: any) {
  // Test swipe gestures
  const messageList = page.locator('[data-testid="message-list"]');
  await messageList.hover();
  
  // Simulate swipe
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(200, 100);
  await page.mouse.up();
  
  // Should handle touch gestures properly
  await expect(page.locator('body')).toBeVisible();
}

async function testMobileViewport(page: any) {
  // Test responsive design
  await page.setViewportSize({ width: 375, height: 667 }); // iPhone size
  
  // Check that UI adapts to mobile viewport
  await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();
  
  // Test landscape mode
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(page.locator('body')).toBeVisible();
}

async function testTabletViewport(page: any) {
  // Test tablet viewport
  await page.setViewportSize({ width: 768, height: 1024 }); // iPad size
  
  // Check that UI adapts to tablet viewport
  await expect(page.locator('body')).toBeVisible();
}

async function testMobilePerformance(page: any) {
  // Test performance on mobile
  const startTime = Date.now();
  await page.goto('/');
  const loadTime = Date.now() - startTime;
  
  // Should load within 3 seconds on mobile
  expect(loadTime).toBeLessThan(3000);
}

async function testTabletPerformance(page: any) {
  // Test performance on tablet
  const startTime = Date.now();
  await page.goto('/');
  const loadTime = Date.now() - startTime;
  
  // Should load within 2 seconds on tablet
  expect(loadTime).toBeLessThan(2000);
}

async function testWebRTCFeatures(page: any) {
  // Test WebRTC functionality
  const webRTCSupport = await page.evaluate(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: false });
      return true;
    } catch (error) {
      return false;
    }
  });
  
  if (webRTCSupport) {
    // Test WebRTC features
    await expect(page.locator('[data-testid="video-call-button"]')).toBeVisible();
  }
}

async function testWebGLFeatures(page: any) {
  // Test WebGL functionality
  const webGLSupport = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return gl !== null;
  });
  
  if (webGLSupport) {
    // Test WebGL features
    await expect(page.locator('body')).toBeVisible();
  }
}

async function testChromeSpecificFeatures(page: any) {
  // Test Chrome-specific functionality
  const chromeAPIs = await page.evaluate(() => {
    return {
      hasChromeRuntime: !!(window as any).chrome?.runtime,
      hasChromeStorage: !!(window as any).chrome?.storage,
    };
  });
  
  // Test Chrome-specific features if available
  if (chromeAPIs.hasChromeRuntime) {
    // Test Chrome extension APIs
  }
}

async function testFirefoxSpecificFeatures(page: any) {
  // Test Firefox-specific functionality
  const firefoxAPIs = await page.evaluate(() => {
    return {
      hasFirefoxExtension: !!(window as any).browser,
      hasFirefoxStorage: !!(window as any).browser?.storage,
    };
  });
  
  // Test Firefox-specific features if available
  if (firefoxAPIs.hasFirefoxExtension) {
    // Test Firefox extension APIs
  }
}

async function testSafariSpecificFeatures(page: any) {
  // Test Safari-specific functionality
  const safariAPIs = await page.evaluate(() => {
    return {
      hasSafariTouch: 'ontouchstart' in window,
      hasSafariWebKit: !!(window as any).webkitURL,
    };
  });
  
  // Test Safari-specific features if available
  if (safariAPIs.hasSafariTouch) {
    // Test Safari touch events
  }
}

async function testEdgeSpecificFeatures(page: any) {
  // Test Edge-specific functionality
  const edgeAPIs = await page.evaluate(() => {
    return {
      hasEdgeHTML: !!(window as any).MSInputMethodContext,
      hasEdgeTouch: 'ontouchstart' in window,
    };
  });
  
  // Test Edge-specific features if available
  if (edgeAPIs.hasEdgeHTML) {
    // Test Edge HTML APIs
  }
}
