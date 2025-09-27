/**
 * Global setup for Playwright E2E tests
 * Starts the backend server and sets up test data
 */

import { chromium, FullConfig } from '@playwright/test';
import { spawn, ChildProcess } from 'child_process';
import { join } from 'path';

let backendProcess: ChildProcess | null = null;

async function globalSetup(config: FullConfig) {
  console.log('🚀 Starting global setup for E2E tests...');

  // Start backend server
  await startBackendServer();

  // Wait for backend to be ready
  await waitForBackend();

  // Setup test data
  await setupTestData();

  console.log('✅ Global setup completed');
}

async function startBackendServer() {
  console.log('📡 Starting backend server...');
  
  const backendPath = join(__dirname, '../../backend');
  
  backendProcess = spawn('uv', ['run', 'python', 'run.py'], {
    cwd: backendPath,
    stdio: 'pipe',
    env: {
      ...process.env,
      DATABASE_URL: 'sqlite:///./test.db',
      JWT_SECRET_KEY: 'test-secret-key-for-e2e-tests',
    },
  });

  backendProcess.stdout?.on('data', (data) => {
    console.log(`Backend: ${data}`);
  });

  backendProcess.stderr?.on('data', (data) => {
    console.error(`Backend Error: ${data}`);
  });

  // Give the server time to start
  await new Promise(resolve => setTimeout(resolve, 5000));
}

async function waitForBackend() {
  console.log('⏳ Waiting for backend to be ready...');
  
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  let attempts = 0;
  const maxAttempts = 30;

  while (attempts < maxAttempts) {
    try {
      const response = await page.goto('http://localhost:8000/docs', { 
        timeout: 5000,
        waitUntil: 'networkidle'
      });
      
      if (response && response.status() === 200) {
        console.log('✅ Backend is ready');
        await browser.close();
        return;
      }
    } catch (error) {
      // Backend not ready yet
    }

    attempts++;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  await browser.close();
  throw new Error('Backend failed to start within timeout');
}

async function setupTestData() {
  console.log('📝 Setting up test data...');
  
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Register test users
    const testUsers = [
      {
        username: 'testuser1',
        email: 'testuser1@example.com',
        password: 'testpassword123',
      },
      {
        username: 'testuser2',
        email: 'testuser2@example.com',
        password: 'testpassword123',
      },
    ];

    for (const user of testUsers) {
      const response = await page.request.post('http://localhost:8000/api/auth/register', {
        data: user,
      });

      if (response.status() === 201) {
        console.log(`✅ Registered test user: ${user.username}`);
      } else {
        console.log(`⚠️ User ${user.username} might already exist`);
      }
    }

    // Store test user tokens for later use
    const loginResponse = await page.request.post('http://localhost:8000/api/auth/login', {
      data: {
        email: 'testuser1@example.com',
        password: 'testpassword123',
      },
    });

    if (loginResponse.ok()) {
      const loginData = await loginResponse.json();
      process.env.TEST_USER_TOKEN = loginData.access_token;
      console.log('✅ Test user token obtained');
    }

  } catch (error) {
    console.error('❌ Failed to setup test data:', error);
  } finally {
    await browser.close();
  }
}

export default globalSetup;
