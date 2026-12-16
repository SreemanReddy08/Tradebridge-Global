import { defineConfig, devices } from '@playwright/test';

/**
 * E2E against a running stack (API on :4000, web on :3000, admin on :3001).
 * Start it with `pnpm infra:up && pnpm build && pnpm --filter @tradebridge/api start` etc., or set
 * E2E_START_SERVERS=1 to let Playwright start production builds.
 */
const start = process.env.E2E_START_SERVERS === '1';

export default defineConfig({
  testDir: './specs',
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) } },
    { name: 'mobile', use: { ...devices['Pixel 7'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) }, testMatch: /landing|responsive/ },
  ],
  webServer: start
    ? [
        { command: 'pnpm --filter @tradebridge/api start', url: 'http://localhost:4000/api/v1/health/live', reuseExistingServer: true, cwd: '../..' },
        { command: 'pnpm --filter @tradebridge/web start', url: 'http://localhost:3000', reuseExistingServer: true, cwd: '../..' },
        { command: 'pnpm --filter @tradebridge/admin start', url: 'http://localhost:3001', reuseExistingServer: true, cwd: '../..' },
      ]
    : undefined,
});
