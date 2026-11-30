import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: process.env.AFTERSHOCK_TEST_BASE_URL ?? 'http://127.0.0.1:4181',
    browserName: 'chromium',
    channel: process.env.CI ? undefined : 'msedge',
    trace: 'retain-on-failure',
  },
  webServer: process.env.AFTERSHOCK_TEST_BASE_URL
    ? undefined
    : {
        command: 'node scripts/preview.mjs',
        url: 'http://127.0.0.1:4181',
        env: { PORT: '4181' },
        reuseExistingServer: false,
        timeout: 60000,
      },
  reporter: 'list',
});
