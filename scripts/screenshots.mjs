// Captures README screenshots from the production build served at a GitHub Pages-style subpath,
// and renders the 1280×640 social preview card from real brand fonts, mark and a licensed dish photo.
// Usage: node scripts/screenshots.mjs [--no-build]
/* global document, window */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { chromium } from '@playwright/test';
import { startSubpathServer } from './serve-subpath.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS_DIR = path.join(root, 'docs', 'screenshots');
const SOCIAL_PREVIEW = path.join(root, 'docs', 'social-preview.png');
const FOOD_JSON = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));
const CUISINE_COUNT = new Set(FOOD_JSON.map((food) => food.cuisine ?? 'malaysia')).size;

const STORAGE_PREFIX = 'danex.makanapamy.v1.';
const PROFILE = {
  'onboarding.v2': { completed: true, version: 2, completedAt: 1_700_000_000_000 },
  'dietaryPreference.v2': 'all',
  'allowReportedHalal.v2': false,
  'location.v2': {
    source: 'manual', label: 'Kuala Lumpur', lat: 3.14, lon: 101.69,
    state: 'kuala_lumpur', locationId: 'kuala-lumpur', savedAt: 1_700_000_000_000,
  },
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
  console.log('Building production bundle before capturing screenshots…');
  const build = spawnSync('npm run build', { cwd: root, shell: true, stdio: 'inherit' });
  if (build.status !== 0) {
    console.error('npm run build failed; screenshots were not captured.');
    process.exit(build.status ?? 1);
  }
}

await mkdir(SHOTS_DIR, { recursive: true });

const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

async function seedProfile(context) {
  await context.addInitScript(({ prefix, values }) => {
    try {
      for (const [key, value] of Object.entries(values)) {
        if (window.localStorage.getItem(prefix + key) === null) {
          window.localStorage.setItem(prefix + key, JSON.stringify(value));
        }
      }
    } catch {
      // ignore storage restrictions
    }
  }, { prefix: STORAGE_PREFIX, values: PROFILE });
}

async function stubApis(page, { tiles = 'real' } = {}) {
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
  // Single Overpass endpoint only (no mirrors); fixture includes explicit dietary tags and a chain brand.
  await page.route(/^https:\/\/overpass-api\.de\//, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        elements: [
          {
            type: 'node', id: 201, lat: 3.1405, lon: 101.687,
            tags: {
              name: 'KFC Bukit Bintang', amenity: 'fast_food', brand: 'KFC', 'diet:halal': 'yes',
              opening_hours: 'Mo-Su 10:00-22:00', 'addr:street': 'Jalan Bukit Bintang',
            },
          },
          {
            type: 'node', id: 202, lat: 3.141, lon: 101.688,
            tags: { name: "McDonald's Bukit Bintang", amenity: 'fast_food', brand: "McDonald's", 'diet:halal': 'no' },
          },
          {
            type: 'node', id: 203, lat: 3.142, lon: 101.689,
            tags: { name: 'Kopi Corner', amenity: 'cafe', opening_hours: 'Mo-Su 08:00-22:00' },
          },
          {
            type: 'node', id: 204, lat: 3.143, lon: 101.69,
            tags: { name: 'Sushi Zen', amenity: 'restaurant', cuisine: 'japanese', 'diet:halal': 'yes' },
          },
          {
            type: 'node', id: 205, lat: 3.144, lon: 101.691,
            tags: { name: 'Roti Bakery', shop: 'bakery', opening_hours: 'Mo-Su 07:00-21:00' },
          },
        ],
      }),
    }),
  );
  await page.route(/^https:\/\/tile\.openstreetmap\.org\//, async (route) => {
    if (tiles === 'real') {
      try {
        await route.continue();
        return;
      } catch {
        // fall through to transparent tile when the network is unavailable
      }
    }
    await route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: TRANSPARENT_PNG });
  });
}

function shotPath(name) {
  return path.join(SHOTS_DIR, name);
}

async function waitForLiveWeather(page) {
  // The weather widget lives inside the collapsed "advanced" <details> on v0.2 home.
  await page.getByTestId('weather-widget').getByText('Live Open-Meteo').waitFor({ state: 'attached' });
}

const browser = await chromium.launch({ executablePath: executablePath || undefined, headless: true });
const server = await startSubpathServer({ port: Number(process.env.SCREENSHOT_PORT || 4187) });
const { url: baseUrl } = server;
console.log(`Capturing screenshots from ${baseUrl}`);

try {
  // ── Desktop screenshots (1440×900) ─────────────────────────────────────
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    locale: 'ms-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
    deviceScaleFactor: 1,
  });
  await seedProfile(desktop);
  const page = await desktop.newPage();
  await stubApis(page);

  await page.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('hero-roll').waitFor();
  await waitForLiveWeather(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: shotPath('home-desktop.png') });

  await page.getByTestId('hero-roll').click();
  await page.getByTestId('recommendation-card').waitFor();
  await page.getByTestId('recommendation-card').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({ path: shotPath('home-result-desktop.png') });

  // v0.2 place mode: real Overpass result card with official Google Maps links.
  await page.getByTestId('mode-place').click();
  await page.getByTestId('hero-roll').click();
  await page.getByTestId('place-card').waitFor();
  await page.getByTestId('place-card').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shotPath('home-place-desktop.png') });

  // Nearby page (/berdekatan).
  await page.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('nearby-search').waitFor();
  await page.getByTestId('nearby-search').click();
  await page.getByTestId('nearby-list').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({ path: shotPath('nearby-desktop.png') });

  await page.goto(`${baseUrl}#/katalog`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('catalog-grid').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({ path: shotPath('catalogue-desktop.png') });

  await page.goto(`${baseUrl}#/tetapan`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({ path: shotPath('settings-desktop.png') });

  await page.goto(`${baseUrl}#/peta`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('map-controls').waitFor();
  await page.locator('.leaflet-container').waitFor();
  await page.waitForTimeout(700);
  await page.getByTestId('search-area').click();
  await page.getByTestId('map-results').waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({ path: shotPath('map-desktop.png') });

  await page.goto(`${baseUrl}#/tentang`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.getByTestId('credits-section').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.screenshot({ path: shotPath('about-desktop.png') });
  await desktop.close();

  // Passport with a few realistic stamps seeded into LocalStorage.
  const passportContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    locale: 'ms-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
    deviceScaleFactor: 1,
  });
  await seedProfile(passportContext);
  const passportPage = await passportContext.newPage();
  await stubApis(passportPage);
  const stamps = ['nasi-dagang', 'nasi-ayam-hainan', 'laksa-penang', 'satay', 'char-kway-teow', 'teh-tarik', 'kolo-mee']
    .filter((id) => FOOD_JSON.some((food) => food.id === id));
  await passportPage.addInitScript((ids) => {
    try {
      window.localStorage.setItem('danex.makanapamy.v1.passport', JSON.stringify(ids));
    } catch {
      // ignore storage restrictions
    }
  }, stamps);
  await passportPage.goto(`${baseUrl}#/pasport`, { waitUntil: 'domcontentloaded' });
  await passportPage.getByTestId('passport-summary').waitFor();
  await passportPage.evaluate(() => document.fonts.ready);
  await passportPage.waitForTimeout(250);
  await passportPage.screenshot({ path: shotPath('passport-desktop.png') });
  await passportContext.close();

  // ── Tablet screenshots (768×1024) ──────────────────────────────────────
  const tablet = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    reducedMotion: 'reduce',
    locale: 'ms-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
    deviceScaleFactor: 1,
  });
  await seedProfile(tablet);
  const tabletPage = await tablet.newPage();
  await stubApis(tabletPage);
  await tabletPage.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
  await tabletPage.getByTestId('hero-roll').waitFor();
  await waitForLiveWeather(tabletPage);
  await tabletPage.evaluate(() => document.fonts.ready);
  await tabletPage.screenshot({ path: shotPath('home-tablet.png') });

  await tabletPage.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
  await tabletPage.getByTestId('nearby-search').waitFor();
  await tabletPage.getByTestId('nearby-search').click();
  await tabletPage.getByTestId('nearby-list').waitFor();
  await tabletPage.waitForTimeout(250);
  await tabletPage.screenshot({ path: shotPath('nearby-tablet.png') });
  await tablet.close();

  // ── Mobile screenshots (390×844) ───────────────────────────────────────
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    locale: 'ms-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
  });
  await seedProfile(mobile);
  const mobilePage = await mobile.newPage();
  await stubApis(mobilePage);
  await mobilePage.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
  await mobilePage.getByTestId('hero-roll').waitFor();
  await waitForLiveWeather(mobilePage);
  await mobilePage.evaluate(() => document.fonts.ready);
  await mobilePage.screenshot({ path: shotPath('home-mobile.png') });

  await mobilePage.getByTestId('hero-roll').tap();
  await mobilePage.getByTestId('recommendation-card').waitFor();
  await mobilePage.getByTestId('recommendation-card').scrollIntoViewIfNeeded();
  await mobilePage.waitForTimeout(300);
  await mobilePage.screenshot({ path: shotPath('home-result-mobile.png') });

  await mobilePage.goto(`${baseUrl}#/berdekatan`, { waitUntil: 'domcontentloaded' });
  await mobilePage.getByTestId('nearby-search').waitFor();
  await mobilePage.getByTestId('nearby-search').tap();
  await mobilePage.getByTestId('nearby-list').waitFor();
  await mobilePage.waitForTimeout(250);
  await mobilePage.screenshot({ path: shotPath('nearby-mobile.png') });

  await mobilePage.goto(`${baseUrl}#/katalog`, { waitUntil: 'domcontentloaded' });
  await mobilePage.getByTestId('catalog-grid').waitFor();
  await mobilePage.waitForTimeout(250);
  await mobilePage.screenshot({ path: shotPath('catalogue-mobile.png') });
  await mobile.close();

  // ── Fresh-visit onboarding screenshots (no seeded profile) ─────────────
  const onboardingDesktop = await browser.newContext({
    viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur',
  });
  const obDesktopPage = await onboardingDesktop.newPage();
  await stubApis(obDesktopPage);
  await obDesktopPage.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
  await obDesktopPage.getByTestId('onboarding').waitFor();
  await obDesktopPage.evaluate(() => document.fonts.ready);
  await obDesktopPage.screenshot({ path: shotPath('onboarding-desktop.png') });
  await obDesktopPage.getByTestId('onboarding-manual').selectOption('kuala-lumpur');
  await obDesktopPage.getByTestId('onboarding-location-continue').click();
  await obDesktopPage.getByTestId('onboarding-diet-halal').check();
  await obDesktopPage.waitForTimeout(200);
  await obDesktopPage.screenshot({ path: shotPath('onboarding-diet-desktop.png') });
  await onboardingDesktop.close();

  const onboardingMobile = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur',
  });
  const obMobilePage = await onboardingMobile.newPage();
  await stubApis(obMobilePage);
  await obMobilePage.goto(`${baseUrl}#/`, { waitUntil: 'domcontentloaded' });
  await obMobilePage.getByTestId('onboarding').waitFor();
  await obMobilePage.evaluate(() => document.fonts.ready);
  await obMobilePage.screenshot({ path: shotPath('onboarding-mobile.png') });
  await obMobilePage.getByTestId('onboarding-manual').selectOption('kuala-lumpur');
  await obMobilePage.getByTestId('onboarding-location-continue').tap();
  await obMobilePage.getByTestId('onboarding-diet-halal').check();
  await obMobilePage.waitForTimeout(200);
  await obMobilePage.screenshot({ path: shotPath('onboarding-diet-mobile.png') });
  await onboardingMobile.close();

  console.log('App screenshots written to docs/screenshots/');

  // ── Social preview (1280×640) ──────────────────────────────────────────
  const font = async (relative) => (await readFile(path.join(root, 'src', 'assets', 'fonts', relative))).toString('base64');
  const spaceGrotesk = await font('space-grotesk-latin-wght-normal.woff2');
  const jakarta = await font('plus-jakarta-sans-latin-wght-normal.woff2');
  const plexMono = await font('ibm-plex-mono-latin-500-normal.woff2');
  const markSvg = (await readFile(path.join(root, 'public', 'brand', 'mark.svg'), 'utf8')).replace(/^<\?xml[^>]*>\s*/, '');
  const photo = (await readFile(path.join(root, 'public', 'food', 'laksa-penang.webp'))).toString('base64');
  const count = FOOD_JSON.length;

  const html = `<!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: "Space Grotesk"; src: url(data:font/woff2;base64,${spaceGrotesk}) format("woff2"); font-weight: 300 700; font-display: block; }
  @font-face { font-family: "Plus Jakarta Sans"; src: url(data:font/woff2;base64,${jakarta}) format("woff2"); font-weight: 200 800; font-display: block; }
  @font-face { font-family: "IBM Plex Mono"; src: url(data:font/woff2;base64,${plexMono}) format("woff2"); font-weight: 500; font-display: block; }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1280px; height: 640px; overflow: hidden; }
  body {
    position: relative; background: #141613; color: #f5f2e9;
    font-family: "Plus Jakarta Sans", sans-serif;
    background-image: radial-gradient(rgba(245,242,233,.09) 1.5px, transparent 1.5px);
    background-size: 18px 18px;
  }
  .glow-lime { position: absolute; width: 520px; height: 520px; border-radius: 999px; right: -160px; top: -200px; background: radial-gradient(rgba(212,250,69,.22) 0 1.5px, transparent 1.6px); background-size: 14px 14px; }
  .chilli { position: absolute; width: 280px; height: 280px; border-radius: 999px; left: -160px; bottom: -190px; background: #ff6347; opacity: .9; }
  .frame { position: relative; height: 100%; padding: 36px 64px; display: grid; grid-template-columns: 1.15fr .85fr; gap: 44px; align-items: center; }
  .eyebrow { display: inline-flex; align-items: center; gap: 10px; font-family: "IBM Plex Mono", monospace; font-size: 15px; letter-spacing: .16em; text-transform: uppercase; color: #d4fa45; }
  .eyebrow i { width: 11px; height: 11px; background: #ff6347; border: 2px solid #141613; display: inline-block; }
  h1 { margin: 12px 0 0; font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 112px; line-height: .82; letter-spacing: -.06em; color: #f5f2e9; }
  h1 .lime { color: #d4fa45; }
  h1 .chilli-text { color: #ff6347; }
  .tagline { margin-top: 18px; max-width: 620px; font-size: 20px; line-height: 1.34; font-weight: 600; color: rgba(245,242,233,.88); }
  .pills { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 8px; }
  .pill { font-family: "IBM Plex Mono", monospace; font-size: 13px; font-weight: 500; letter-spacing: .03em; padding: 7px 12px; border-radius: 6px; border: 2px solid rgba(245,242,233,.32); color: #f5f2e9; white-space: nowrap; }
  .pill.lime { background: #d4fa45; color: #141613; border-color: #141613; font-weight: 700; }
  .brand-row { margin-top: 18px; display: flex; align-items: center; gap: 14px; font-family: "IBM Plex Mono", monospace; font-size: 13px; letter-spacing: .07em; text-transform: uppercase; color: rgba(245,242,233,.72); }
  .brand-row img { width: 40px; height: 40px; border-radius: 10px; }
  .photo-wrap { position: relative; justify-self: center; width: 100%; max-width: 430px; transform: rotate(2.2deg); }
  .photo-back { position: absolute; inset: 0; background: #d4fa45; border-radius: 18px; transform: translate(18px, 18px); }
  .photo-card { position: relative; background: #f5f2e9; border: 4px solid #141613; border-radius: 18px; overflow: hidden; box-shadow: 0 0 0 4px #141613; }
  .photo-card img { display: block; width: 100%; height: 360px; object-fit: cover; }
  .photo-meta { padding: 16px 20px 18px; color: #141613; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .photo-meta strong { display: block; font-family: "Space Grotesk", sans-serif; font-size: 25px; line-height: 1; letter-spacing: -.02em; }
  .photo-meta span { font-family: "IBM Plex Mono", monospace; font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: rgba(20,22,19,.72); }
  .price { flex: none; background: #ff6347; border: 2px solid #141613; border-radius: 8px; padding: 8px 11px; font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 19px; line-height: 1; box-shadow: 3px 3px 0 #141613; }
  .tape { position: absolute; z-index: 5; top: -16px; left: 26px; background: #d4fa45; color: #141613; border: 2px solid #141613; font-family: "IBM Plex Mono", monospace; font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; padding: 6px 14px; transform: rotate(-4deg); box-shadow: 3px 3px 0 #141613; }
  .stamp { position: absolute; right: -22px; top: 238px; width: 106px; height: 106px; border-radius: 999px; background: #141613; color: #d4fa45; border: 3px solid #d4fa45; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: "IBM Plex Mono", monospace; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; text-align: center; line-height: 1.3; transform: rotate(-10deg); box-shadow: 4px 4px 0 rgba(0,0,0,.45); }
  .stamp b { font-family: "Space Grotesk", sans-serif; font-size: 28px; letter-spacing: -.02em; line-height: 1; }
</style>
</head>
<body>
  <div class="glow-lime"></div>
  <div class="chilli"></div>
  <div class="frame">
    <div>
      <span class="eyebrow"><i></i>DanexLab · Experiment 001 · Edisi 002</span>
      <h1>MAKAN<br><span class="lime">APA</span><br>MY<span class="chilli-text">?</span></h1>
      <p class="tagline">Lapar, tapi tak tahu nak makan apa?<br>Kami pilihkan. Kau pergi makan je.</p>
      <div class="pills">
        <span class="pill lime">${count} hidangan · ${CUISINE_COUNT} pilihan masakan</span>
        <span class="pill">Halal · Non-Halal · Semua</span>
        <span class="pill">BM / EN</span>
        <span class="pill">RM0 · Tiada AI</span>
      </div>
      <div class="brand-row"><img src="data:image/svg+xml;base64,${Buffer.from(markSvg).toString('base64')}" alt="" /><span>MakanApaMY · oleh Danish Asyraf<br>#MakanApaMY · makanapamy</span></div>
    </div>
    <div class="photo-wrap">
      <span class="tape">Lapar? Kami pilihkan.</span>
      <div class="photo-back"></div>
      <div class="photo-card">
        <img src="data:image/webp;base64,${photo}" alt="" />
        <div class="photo-meta">
          <div><strong>Laksa Penang</strong><span>Pulau Pinang · Mi &amp; laksa</span></div>
          <div class="price">RM6–10</div>
        </div>
      </div>
      <div class="stamp"><b>RM0</b>tiada akaun<br>tiada iklan</div>
    </div>
  </div>
</body>
</html>`;

  const social = await browser.newContext({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
  const socialPage = await social.newPage();
  await socialPage.setContent(html, { waitUntil: 'load' });
  await socialPage.evaluate(async () => {
    await document.fonts.ready;
    const image = document.querySelector('.photo-card img');
    if (image && !(image.complete && image.naturalWidth > 0)) {
      await new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      });
    }
  });
  await socialPage.screenshot({ path: SOCIAL_PREVIEW, clip: { x: 0, y: 0, width: 1280, height: 640 } });
  await social.close();

  const meta = await sharp(SOCIAL_PREVIEW).metadata();
  if (meta.width !== 1280 || meta.height !== 640) {
    throw new Error(`Social preview must be 1280×640, got ${meta.width}×${meta.height}`);
  }
  console.log(`Social preview written to docs/social-preview.png (${meta.width}×${meta.height})`);
} finally {
  await browser.close();
  await server.close();
}
