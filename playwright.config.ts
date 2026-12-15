import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (frontend design, testing section): run against a backend started with demo seed data
 * (docker compose up, or `dotnet run` with Seed:DemoData=true). E2E_BASE_URL points at the web app;
 * without it Playwright starts the Vite dev server, which proxies /api and /hubs to the API on :5080.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './tests/e2e',
  // The flows share one outlet's live data (tables, shift, invoice numbers), so they run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'en-US',
    timezoneId: 'Asia/Kathmandu',
    // No animations: axe and screenshots never catch a half-faded element.
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/, use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'chrome', dependencies: ['setup'], use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    // Tablet viewport for waiters and cashiers (iPad-sized landscape, touch input) in the same Chrome engine.
    { name: 'tablet', dependencies: ['setup'], use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run dev -- --port 5173 --strictPort', url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
