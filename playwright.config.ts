import { defineConfig, devices } from '@playwright/test';

const isMotionParityOnlyRun = process.argv.some(argument => argument.includes('motion-export-parity.spec.ts'));
if (process.env.PLAYWRIGHT_FIREBASE_EMULATOR === 'true' && !isMotionParityOnlyRun) {
  process.env.R2_S3_ENDPOINT ??= 'https://test-account.r2.cloudflarestorage.com';
}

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
        FIREBASE_WEB_API_KEY: process.env.FIREBASE_WEB_API_KEY || 'demo-api-key',
        FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099',
        // Authenticated asset-reservation E2E tests need a configured signer.
        // These are test-only credentials; upload-url signing is local and does
        // not contact the placeholder S3 endpoint.
        ...(!isMotionParityOnlyRun ? {
          R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID || 'test-account',
          R2_BUCKET_NAME: process.env.R2_BUCKET_NAME || 'studio-private',
          R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || 'test-access-key',
          R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || 'test-secret-key',
          R2_S3_ENDPOINT: process.env.R2_S3_ENDPOINT || 'https://test-account.r2.cloudflarestorage.com',
          R2_USER_STORAGE_QUOTA_BYTES: process.env.R2_USER_STORAGE_QUOTA_BYTES || '100',
        } : {}),
        ASSET_CLEANUP_AUDIENCE: process.env.ASSET_CLEANUP_AUDIENCE || 'https://cleanup.test',
        ASSET_CLEANUP_INVOKER_EMAIL: process.env.ASSET_CLEANUP_INVOKER_EMAIL || 'cleanup@demo-conversation-studio.iam.gserviceaccount.com',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    }] : []),
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      // The browser calls this full-stack server directly; preserve test mode
      // so Firestore's emulator fallback and the in-memory rate limiter stay active.
      env: {
        NODE_ENV: 'test',
        FIRESTORE_EMULATOR_TRANSACTION_FALLBACK: 'true',
        FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085',
        FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio',
        FIREBASE_WEB_API_KEY: process.env.FIREBASE_WEB_API_KEY || 'demo-api-key',
        FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099',
        RATE_LIMIT_IN_MEMORY_TEST_ADAPTER: 'true',
        ...(!isMotionParityOnlyRun ? {
          R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID || 'test-account',
          R2_BUCKET_NAME: process.env.R2_BUCKET_NAME || 'studio-private',
          R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || 'test-access-key',
          R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || 'test-secret-key',
          R2_S3_ENDPOINT: process.env.R2_S3_ENDPOINT || 'https://test-account.r2.cloudflarestorage.com',
          R2_USER_STORAGE_QUOTA_BYTES: process.env.R2_USER_STORAGE_QUOTA_BYTES || '100',
        } : {}),
        ASSET_CLEANUP_AUDIENCE: process.env.ASSET_CLEANUP_AUDIENCE || 'https://cleanup.test',
        ASSET_CLEANUP_INVOKER_EMAIL: process.env.ASSET_CLEANUP_INVOKER_EMAIL || 'cleanup@demo-conversation-studio.iam.gserviceaccount.com',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
