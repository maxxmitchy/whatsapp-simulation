import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
          ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } }
          : {}),
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : [
    ...(process.env.PLAYWRIGHT_FIREBASE_EMULATOR === 'true' ? [{
      command: 'npm run server:dev',
      url: 'http://127.0.0.1:8080/healthz',
      // Keep the API process on the emulator-safe rate-limit adapter. The
      // browser runner and API server are separate webServer processes.
      env: {
        NODE_ENV: 'test',
        FIRESTORE_EMULATOR_TRANSACTION_FALLBACK: 'true',
        // Browser E2E exercises API auth and quotas; Firestore persistence is covered by the dedicated emulator integration test.
        RATE_LIMIT_IN_MEMORY_TEST_ADAPTER: 'true',
        // The API server is spawned as a separate Playwright webServer process.
        // Pass the emulator endpoints explicitly so its rate-limit adapter never
        // falls through to production Firestore transaction semantics in CI.
        FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085',
        FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio',
        FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    }] : []),
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      // This is the Vite-backed server the browser actually calls. It sets
      // NODE_ENV=development in server.ts, so pass the explicit E2E-only
      // rate-limit adapter flag to this process as well.
      env: {
        RATE_LIMIT_IN_MEMORY_TEST_ADAPTER: 'true',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
