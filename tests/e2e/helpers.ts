// Shared helpers for Playwright end-to-end tests. Tests run against the production build
// served from a GitHub Pages-style subpath (see playwright.config.ts and scripts/serve-subpath.mjs).
import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface Food {
  id: string;
  nameMs: string;
  nameEn: string;
  descMs: string;
  descEn: string;
  state: string;
  states: string[];
  category: string;
  cuisine: string;
  halalGuidance: string;
  priceMin: number;
  priceMax: number;
  meals: string[];
  weather: string[];
  moods: string[];
  dietary: string[];
  image: string;
  imageCredit: { author: string; license: string; licenseUrl: string; sourceUrl: string; via: string };
  sources: Array<{ label: string; url: string }>;
}

export const FOODS = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src', 'data', 'foods.json'), 'utf8'),
) as Food[];
export const FOOD_BY_ID = new Map(FOODS.map((food) => [food.id, food]));
export const FALLBACK_IMAGE = 'food/fallback.svg';
export const STORAGE_PREFIX = 'danex.makanapamy.v1.';
export const SUBPATH = '/danexlab-makanapamy/';

// 1×1 transparent PNG for OpenStreetMap tile requests during tests.
export const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export type WeatherStub = 'rain' | 'sunny' | 'cool' | 'fail';
export type OverpassStub = 'ok' | 'empty' | 'fail';
export type TileStub = 'ok' | 'fail';

export interface StubOptions {
  weather?: WeatherStub;
  overpass?: OverpassStub;
  tiles?: TileStub;
  /** Optional custom Overpass JSON payload (overrides the default two-place body when overpass is "ok"). */
  overpassBody?: unknown;
}

export function openMeteoBody(weather: Exclude<WeatherStub, 'fail'>) {
  const temperature = weather === 'sunny' ? 34 : weather === 'cool' ? 22 : 27;
  const code = weather === 'sunny' ? 1 : weather === 'cool' ? 3 : 63;
  return {
    current: {
      temperature_2m: temperature,
      apparent_temperature: temperature + 1,
      relative_humidity_2m: 82,
      weather_code: code,
      precipitation: weather === 'rain' ? 3.1 : 0,
      wind_speed_10m: 5,
    },
  };
}

export function overpassBody() {
  return {
    elements: [
      {
        type: 'node',
        id: 101,
        lat: 3.14,
        lon: 101.687,
        tags: { name: 'Warung Nasi Lemak Ali', amenity: 'restaurant', cuisine: 'malaysian', 'addr:street': 'Jalan Contoh' },
      },
      {
        type: 'node',
        id: 102,
        lat: 3.142,
        lon: 101.69,
        tags: { name: 'Kopi Corner', amenity: 'cafe', opening_hours: 'Mo-Su 08:00-22:00' },
      },
    ],
  };
}

/**
 * Stub every third-party HTTP dependency with CORS headers:
 * Open-Meteo (weather), the single Overpass endpoint, and OpenStreetMap tiles.
 * Individual tests can override a route afterwards; Playwright matches the most recently added route first.
 */
export async function stubApis(page: Page, options: StubOptions = {}): Promise<void> {
  const { weather = 'rain', overpass = 'ok', tiles = 'ok', overpassBody: customBody } = options;

  await page.route(/^https:\/\/api\.open-meteo\.com\//, async (route) => {
    if (weather === 'fail') {
      await route.abort('failed');
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(openMeteoBody(weather)),
    });
  });

  await page.route(/^https:\/\/overpass-api\.de\//, async (route) => {
    if (overpass === 'fail') {
      await route.abort('failed');
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(overpass === 'empty' ? { elements: [] } : (customBody ?? overpassBody())),
    });
  });

  await page.route(/^https:\/\/tile\.openstreetmap\.org\//, async (route) => {
    if (tiles === 'fail') {
      await route.abort('failed');
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
      body: TRANSPARENT_PNG,
    });
  });
}

/**
 * Seed LocalStorage before the app boots. Existing values are kept on later navigations so
 * reload tests still observe what the app persisted; pass `overwrite` to force values.
 */
export async function seedStorage(page: Page, values: Record<string, unknown>, overwrite = false): Promise<void> {
  await page.addInitScript(
    ({ prefix, payload, force }) => {
      try {
        for (const [key, value] of Object.entries(payload)) {
          const storageKey = prefix + key;
          if (force || window.localStorage.getItem(storageKey) === null) {
            window.localStorage.setItem(storageKey, JSON.stringify(value));
          }
        }
      } catch {
        // Storage is unavailable (e.g. about:blank); the app handles the same failure gracefully.
      }
    },
    { prefix: STORAGE_PREFIX, payload: values, force: overwrite },
  );
}

export interface GotoOptions {
  /** Set to false to exercise first-visit onboarding instead of seeding a completed profile. */
  onboarding?: boolean;
  /** Seed a saved coarse location (default Kuala Lumpur) so place mode and the location chip have data. */
  location?: boolean;
  preference?: 'halal' | 'non_halal' | 'all';
  allowReportedHalal?: boolean;
}

export const E2E_LOCATION = {
  source: 'manual', label: 'Kuala Lumpur', lat: 3.14, lon: 101.69,
  state: 'kuala_lumpur', locationId: 'kuala-lumpur', savedAt: 1_700_000_000_000,
};

export async function gotoApp(page: Page, hash = '#/', options: GotoOptions = {}): Promise<void> {
  if (options.onboarding !== false) {
    await seedStorage(page, {
      'onboarding.v2': { completed: true, version: 2, completedAt: 1_700_000_000_000 },
      'dietaryPreference.v2': options.preference ?? 'all',
      'allowReportedHalal.v2': options.allowReportedHalal ?? false,
      ...(options.location === false ? {} : { 'location.v2': E2E_LOCATION }),
    });
  }
  await page.goto(hash, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('main')).toBeVisible();
}

/** Attach request/console/error recorders before navigating. */
export function trackPage(page: Page) {
  const requests: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  return { requests, consoleErrors, pageErrors };
}

export function externalRequests(requests: string[], origin: string): string[] {
  return requests.filter((url) => !url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:'));
}

export async function waitForLiveWeather(page: Page): Promise<void> {
  const widget = page.getByTestId('weather-widget');
  await expect(widget).toContainText('Live Open-Meteo');
}

/** Click the main roll CTA and wait for the settled recommendation card (reduced motion: ~120 ms). */
export async function roll(page: Page): Promise<void> {
  await page.getByTestId('hero-roll').click();
  await expect(page.getByTestId('recommendation-card')).toBeVisible();
}

/** Click "another pick" on the settled recommendation card. */
export async function reroll(page: Page): Promise<void> {
  const card = page.getByTestId('recommendation-card');
  await page.getByTestId('reroll-button').click();
  // The card unmounts while the reel spins and remounts settled.
  await expect(card).toBeVisible();
}

export async function displayedDish(page: Page): Promise<Food> {
  const name = (await page.getByTestId('dish-name').textContent())?.trim() ?? '';
  const food = FOODS.find((item) => item.nameMs === name || item.nameEn === name);
  if (!food) throw new Error(`Displayed dish "${name}" is not in the catalogue`);
  return food;
}

export function formatMYR(min: number, max: number): string {
  const low = Math.round(min);
  const high = Math.round(max);
  return low === high ? `RM${low}` : `RM${low}–${high}`;
}

export function isLightChoice(food: Food): boolean {
  const lightMood = food.moods.includes('sihat') || food.moods.includes('ringan');
  return lightMood && !food.dietary.includes('fried') && !food.dietary.includes('contains-alcohol');
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const offenders: string[] = [];
    const width = doc.clientWidth;
    if (doc.scrollWidth > width + 1) {
      for (const element of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
        const rect = element.getBoundingClientRect();
        if (rect.width > 0 && (rect.right > width + 1 || rect.left < -1)) {
          const style = window.getComputedStyle(element);
          // Decorative elements clipped by an overflow-hidden ancestor do not create page scroll.
          let ancestor = element.parentElement;
          let clipped = false;
          while (ancestor && ancestor !== document.body) {
            const ancestorStyle = window.getComputedStyle(ancestor);
            if (/(hidden|clip|auto|scroll)/.test(ancestorStyle.overflowX)) {
              clipped = true;
              break;
            }
            ancestor = ancestor.parentElement;
          }
          if (!clipped && style.position !== 'fixed') {
            offenders.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 60)} right=${Math.round(rect.right)}`);
          }
        }
      }
    }
    return { scrollWidth: doc.scrollWidth, clientWidth: width, offenders: offenders.slice(0, 8) };
  });
  expect(
    overflow.scrollWidth,
    `Horizontal overflow: scrollWidth ${overflow.scrollWidth} > viewport ${overflow.clientWidth}. Offenders: ${overflow.offenders.join('; ')}`,
  ).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

export async function bodyText(page: Page): Promise<string> {
  return (await page.locator('body').innerText()).replace(/\s+/g, ' ').trim();
}

export { expect };


/** Richer Overpass fixture with explicit dietary tags and a recognised chain brand. */
export function nearbyOverpassBody() {
  return {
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
    ],
  };
}
