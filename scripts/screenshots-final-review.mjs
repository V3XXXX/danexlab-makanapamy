// Captures FULL-PAGE screenshots for the owner's final pre-release review from the production
// build served at the GitHub Pages subpath. Nearby states are driven by the real recorded Overpass
// responses in docs_dev/live-overpass-<location>-3000.json (from `npm run check:live-nearby`);
// the script refuses to fabricate establishment data. Open-Meteo is stubbed for deterministic
// weather copy. Coordinates shown are the app's rounded 2 d.p. origin, as in production.
// Usage: node scripts/screenshots-final-review.mjs [--no-build]
/* global document, window */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { chromium } from '@playwright/test';
import { startSubpathServer } from './serve-subpath.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS_DIR = path.join(root, 'docs', 'screenshots', 'final-review');
const LIVE_DIR = path.join(root, 'docs_dev');
const STORAGE_PREFIX = 'danex.makanapamy.v1.';
const SAVED_AT = 1_700_000_000_000;

const LOCATIONS = {
  kl: { id: 'kuala-lumpur', label: 'Kuala Lumpur', lat: 3.14, lon: 101.69, state: 'kuala_lumpur' },
  pj: { id: 'petaling-jaya', label: 'Petaling Jaya', lat: 3.11, lon: 101.61, state: 'selangor' },
};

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

if (!process.argv.includes('--no-build')) {
  console.log('Building production bundle before capturing final-review screenshots…');
  const build = spawnSync('npm run build', { cwd: root, shell: true, stdio: 'inherit' });
  if (build.status !== 0) {
    console.error('npm run build failed; screenshots were not captured.');
    process.exit(build.status ?? 1);
  }
}

const LIVE = {};
for (const [key, location] of Object.entries(LOCATIONS)) {
  const file = path.join(LIVE_DIR, `live-overpass-${location.id}-3000.json`);
  if (!existsSync(file)) {
    console.error(`Missing recorded live Overpass response: ${path.relative(root, file)}`);
    console.error('Run "npm run check:live-nearby" first (bounded, 3 requests) or restore the recorded file.');
    process.exit(1);
  }
  LIVE[key] = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(LIVE[key].elements) || LIVE[key].elements.length === 0) {
    console.error(`Recorded live response is empty: ${path.relative(root, file)}`);
    process.exit(1);
  }
}

await mkdir(SHOTS_DIR, { recursive: true });

const manifest = [];
const browser = await chromium.launch({ executablePath: executablePath || undefined, headless: true });
const server = await startSubpathServer({ port: Number(process.env.FINAL_REVIEW_PORT || 4190) });
const baseUrl = server.url;
console.log(`Capturing full-page final-review screenshots from ${baseUrl}`);

async function seedProfile(context, { preference = 'all', allowReported = false, theme = 'light', location = LOCATIONS.kl } = {}) {
  const values = {
    'onboarding.v2': { completed: true, version: 2, completedAt: SAVED_AT },
    'dietaryPreference.v2': preference,
    'allowReportedHalal.v2': allowReported,
    'theme': theme,
    'location.v2': {
      source: 'manual', label: location.label, lat: location.lat, lon: location.lon,
      state: location.state, locationId: location.id, savedAt: SAVED_AT,
    },
  };
  await context.addInitScript(({ prefix, stored }) => {
    try {
      for (const [key, value] of Object.entries(stored)) {
        if (window.localStorage.getItem(prefix + key) === null) {
          window.localStorage.setItem(prefix + key, JSON.stringify(value));
        }
      }
    } catch {
      // ignore storage restrictions
    }
  }, { prefix: STORAGE_PREFIX, stored: values });
}

function rawForRequest(postData) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(postData || '').replace(/^data=/, ''));
  } catch {
    return null;
  }
  for (const [key, location] of Object.entries(LOCATIONS)) {
    if (decoded.includes(`(around:3000,${location.lat},${location.lon})`)) return LIVE[key];
  }
  return null;
}

async function stubApis(page) {
  await page.route(/^https:\/\/api\.open-meteo\.com\//, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        current: {
          temperature_2m: 27, apparent_temperature: 28, relative_humidity_2m: 88,
          weather_code: 63, precipitation: 2.4, wind_speed_10m: 6,
        },
      }),
    }),
  );
  // Serve ONLY the recorded live Overpass response matching the rounded query coordinates.
  await page.route(/^https:\/\/overpass-api\.de\//, async (route) => {
    const raw = rawForRequest(route.request().postData());
    if (!raw) {
      await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'no recorded live fixture for this query' }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(raw),
    });
  });
}

async function snap(page, filename, state, notes) {
  await page.evaluate(() => document.fonts.ready);
  // Let any click-triggered smooth scrollIntoView finish before resetting to the top, so the
  // sticky header is captured at the top of the full-page image instead of mid-page.
  await page.waitForTimeout(900);
  let scrollY = -1;
  let stable = 0;
  for (let attempt = 0; attempt < 16 && stable < 2; attempt += 1) {
    await page.evaluate(() => {
      const root = document.documentElement;
      root.style.scrollBehavior = 'auto';
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
    await page.waitForTimeout(120);
    scrollY = await page.evaluate(() => window.scrollY);
    stable = scrollY === 0 ? stable + 1 : 0;
  }
  if (scrollY !== 0) throw new Error(`Page did not stay at the top before ${filename}: scrollY=${scrollY}`);
  const file = path.join(SHOTS_DIR, filename);
  await page.screenshot({ path: file, fullPage: true });
  const meta = await sharp(file).metadata();
  manifest.push({ file: path.relative(root, file), state, notes, width: meta.width, height: meta.height });
  console.log(`  ✓ ${filename} (${meta.width}×${meta.height}) — ${state}`);
}

const DESKTOP = { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', deviceScaleFactor: 1 };
const MOBILE = { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function waitWeather(page) {
  await page.getByTestId('weather-widget').getByText('Live Open-Meteo').waitFor({ state: 'attached' });
}

try {
  // 1 + 2 — Fresh-visit onboarding, both steps.
  {
    const context = await browser.newContext(DESKTOP);
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('onboarding').waitFor();
    await snap(page, '01-onboarding-location.png', 'First-time location onboarding', 'Fresh LocalStorage; step 1 "Kau dekat mana sekarang?" before any GPS request.');
    await page.getByTestId('onboarding-manual').selectOption('kuala-lumpur');
    await page.getByTestId('onboarding-location-continue').click();
    await page.getByTestId('onboarding-diet-all').waitFor();
    await snap(page, '02-onboarding-dietary.png', 'Dietary preference onboarding', 'Step 2 after manual Kuala Lumpur; no preference preselected.');
    await context.close();
  }

  // 3 + 4 — Returning-user home and dish recommendation result.
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'all', location: LOCATIONS.kl });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('hero-roll').waitFor();
    await waitWeather(page);
    await snap(page, '03-returning-home.png', 'Returning-user homepage', 'Seeded profile: onboarding complete, preference Semua, manual Kuala Lumpur; day mode.');
    await page.getByTestId('hero-roll').click();
    await page.getByTestId('recommendation-card').waitFor();
    await snap(page, '04-food-recommendation.png', 'Food recommendation result', 'Dish mode result after clicking "Pilih makanan aku"; zero Overpass calls.');
    await context.close();
  }

  // 5 — Nearby restaurant recommendation (real recorded live KL Overpass response, 60 places).
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'all', location: LOCATIONS.kl });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('nearby-search').waitFor();
    await page.getByTestId('nearby-search').click();
    await page.getByTestId('nearby-list').waitFor();
    await snap(page, '05-nearby-recommendation.png', 'Nearby restaurant recommendation', 'Real recorded live Overpass response for rounded Kuala Lumpur (3.14,101.69, 3 km): 60 returned places, first 12 shown with progressive "Show more".');
    await context.close();
  }

  // 6 — Halal mode with explicit community-reported opt-in (KL has 1 reported place, 0 verified).
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'halal', allowReported: true, location: LOCATIONS.kl });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('hero-roll').waitFor();
    await waitWeather(page);
    await page.getByTestId('mode-place').click();
    await page.getByTestId('hero-roll').click();
    await page.getByTestId('place-card').waitFor();
    await snap(page, '06-halal-mode.png', 'Halal mode (community-reported opt-in)', 'Seed: Halal + allow community-reported OSM tags. KL live data has 0 verified and 1 community-reported place (McDonald\'s, diet:halal=yes). Card shows "Halal dilaporkan komuniti", not JAKIM certification.');
    await context.close();
  }

  // 7 — Non-Halal mode (Petaling Jaya recorded live response: 1 explicit non_halal place).
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'non_halal', location: LOCATIONS.pj });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('nearby-search').waitFor();
    await page.getByTestId('nearby-search').click();
    await page.getByTestId('nearby-list').waitFor();
    await snap(page, '07-non-halal-mode.png', 'Non-Halal mode', 'Seed: Non-Halal, Petaling Jaya. Real recorded live Overpass response (3.11,101.61, 3 km): explicit diet:halal=no only (Loong Seng Dim Sum); unknown statuses excluded.');
    await context.close();
  }

  // 8 — Fast-food discovery (KL real response filtered to fast_food).
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'all', location: LOCATIONS.kl });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('nearby-search').waitFor();
    await page.getByTestId('nearby-search').click();
    await page.getByTestId('nearby-list').waitFor();
    await page.getByTestId('nearby-kind').selectOption('fast_food');
    await page.waitForFunction(() => {
      const count = document.querySelector('[data-testid="nearby-count"]');
      const cards = document.querySelectorAll('[data-testid="nearby-list"] [data-testid="place-card"]');
      return Boolean(count && /\b7\b/.test(count.textContent || '') && cards.length === 7);
    });
    await snap(page, '08-fast-food-discovery.png', 'Fast-food discovery', 'KL real recorded response filtered locally to Kind = Fast food: 7 actual OSM fast_food places (KFC, McDonald\'s, etc. as tagged in OSM).');
    await context.close();
  }

  // 9 — Strict Halal mode empty state and Google Maps / JAKIM fallback (no verified establishments).
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'halal', allowReported: false, location: LOCATIONS.kl });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('nearby-search').waitFor();
    await page.getByTestId('nearby-search').click();
    await page.getByTestId('nearby-empty').waitFor();
    await page.getByTestId('nearby-gmaps-fallback').waitFor();
    await page.getByTestId('nearby-jakim-link').waitFor();
    await snap(page, '09-google-maps-fallback.png', 'Google Maps fallback (strict Halal empty state)', 'Seed: strict Halal (no community opt-in), KL. 0 verified halal places exist in this app; empty state explains limits, offers radius expand, explicit community-reported opt-in, official keyless Google Maps search fallback, and JAKIM halal.gov.my link.');
    await context.close();
  }

  // 10 — Mobile navigation (header menu drawer open + fixed bottom nav).
  {
    const context = await browser.newContext(MOBILE);
    await seedProfile(context, { preference: 'all', location: LOCATIONS.kl });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('hero-roll').waitFor();
    await page.locator('header button[aria-controls="mobile-menu"]').click();
    await page.locator('#mobile-menu').waitFor();
    await snap(page, '10-mobile-navigation.png', 'Mobile navigation (full page)', '390×844 mobile returning home with header menu open (primary + secondary destinations, theme toggle) and fixed bottom nav. Full-page capture; fixed elements render at the initial viewport position.');
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
    await page.waitForTimeout(200);
    const viewportFile = path.join(SHOTS_DIR, '10-mobile-navigation-viewport.png');
    await page.screenshot({ path: viewportFile, fullPage: false });
    const viewportMeta = await sharp(viewportFile).metadata();
    manifest.push({ file: path.relative(root, viewportFile), state: 'Mobile navigation (viewport companion)', notes: '390×844 viewport capture showing the open header menu and fixed bottom nav without full-page fixed-element artefacts.', width: viewportMeta.width, height: viewportMeta.height });
    console.log(`  ✓ 10-mobile-navigation-viewport.png (${viewportMeta.width}×${viewportMeta.height}) — viewport companion`);
    await context.close();
  }

  // 11 — Dark mode (returning home).
  {
    const context = await browser.newContext(DESKTOP);
    await seedProfile(context, { preference: 'all', location: LOCATIONS.kl, theme: 'dark' });
    const page = await context.newPage();
    await stubApis(page);
    await page.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('hero-roll').waitFor();
    await waitWeather(page);
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    if (theme !== 'dark') throw new Error(`Dark theme did not apply (data-theme=${theme})`);
    await snap(page, '11-dark-mode.png', 'Dark mode', 'Seeded profile: onboarding complete, preference Semua, Kuala Lumpur, theme dark; returning home.');
    await context.close();
  }

  await writeFile(path.join(LIVE_DIR, 'final-review-screenshots.json'), JSON.stringify({ capturedAt: new Date().toISOString(), baseUrl, shots: manifest }, null, 2), 'utf8');
  console.log(`\n${manifest.length} full-page screenshots written to docs/screenshots/final-review/`);
  console.log('Manifest: docs_dev/final-review-screenshots.json');
} finally {
  await browser.close();
  await server.close();
}
