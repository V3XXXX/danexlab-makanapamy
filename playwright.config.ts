import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

// Use a locally installed Google Chrome when present (RM0, no browser download required).
// If none is found Playwright falls back to its own managed Chromium (`npx playwright install chromium`).
const CHROME_CANDIDATES = [
  process.env.PLAYWRIGHT_CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter((candidate): candidate is string => Boolean(candidate));

const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
const launchOptions = executablePath ? { executablePath } : {};
const PORT = Number(process.env.E2E_PORT || 4173);
const BASE_URL = `http://127.0.0.1:${PORT}/danexlab-makanapamy/`;

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-results',
  // Tests only touch their own browser context; one worker keeps the trace and preview server stable.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    browserName: 'chromium',
    headless: true,
    locale: 'ms-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    launchOptions,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop-chrome',
      testIgnore: /mobile\.spec\.ts/,
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile-chrome',
      testMatch: /mobile\.spec\.ts/,
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: {
    // Always test the production build served under a repository subpath, like GitHub Pages.
    command: `npm run build && node scripts/serve-subpath.mjs --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI && process.env.E2E_REUSE_SERVER !== '0',
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
