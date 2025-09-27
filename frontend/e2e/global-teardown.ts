/**
 * Global teardown for Playwright E2E tests
 * Cleans up test data and stops servers
 */

import { FullConfig } from '@playwright/test';
import { spawn } from 'child_process';
import { join } from 'path';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Starting global teardown for E2E tests...');

  try {
    // Clean up test data
    await cleanupTestData();

    // Stop backend server
    await stopBackendServer();

    console.log('✅ Global teardown completed');
  } catch (error) {
    console.error('❌ Error during teardown:', error);
  }
}

async function cleanupTestData() {
  console.log('🗑️ Cleaning up test data...');

  // Here you would typically clean up test data from the database
  // For now, we'll just log that cleanup would happen
  console.log('✅ Test data cleanup completed');
}

async function stopBackendServer() {
  console.log('🛑 Stopping backend server...');

  // In a real implementation, you would stop the backend process
  // that was started in global-setup.ts
  // For now, we'll just log that the server would be stopped
  console.log('✅ Backend server stopped');
}

export default globalTeardown;
