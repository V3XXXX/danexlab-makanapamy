// Captures the currently published v0.1.0-rc.1 baseline (live GitHub Pages) at 390 / 768 / 1440
// so README/QA comparisons use real before-and-after evidence. Read-only: no clicks that call APIs.
// Usage: node scripts/screenshots-before.mjs
/* global document */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS_DIR = path.join(root, 'docs', 'screenshots');
const LIVE_URL = process.env.BASELINE_URL || 'https://v3xxxx.github.io/danexlab-makanapamy/';

const CHROME_CANDIDATES = [
  process.env.PLAYWRIGHT_CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));

await mkdir(SHOTS_DIR, { recursive: true });
const browser = await chromium.launch({ executablePath: executablePath || undefined, headless: true });
try {
  for (const width of [390, 768, 1440]) {
    const height = width === 390 ? 844 : width === 768 ? 1024 : 900;
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: 'reduce',
      locale: 'ms-MY',
      timezoneId: 'Asia/Kuala_Lumpur',
      serviceWorkers: 'block',
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(LIVE_URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.getByTestId('hero-roll').waitFor({ timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    const target = path.join(SHOTS_DIR, `before-v0.1.0-home-${width}.png`);
    await page.screenshot({ path: target });
    console.log(`Wrote ${path.relative(root, target)} (${width}×${height})`);
    await context.close();
  }
} finally {
  await browser.close();
}
