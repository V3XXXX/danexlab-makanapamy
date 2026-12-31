import { test } from '@playwright/test';
import { E2E_LOCATION, expect, roll, seedStorage } from './helpers';

// This is the one spec that runs with the real service worker (other specs block it for deterministic stubs).
test.use({ serviceWorkers: 'allow' });

test.describe('PWA — service worker, manifest and offline use', () => {
  test('registers a scoped service worker, precaches the app and works offline on deep hash routes', async ({ page, context }) => {
    const weatherKey = 'weather:3.14,101.69';
    await seedStorage(page, {
      'onboarding.v2': { completed: true, version: 2, completedAt: 1_700_000_000_000 },
      'dietaryPreference.v2': 'all',
      'allowReportedHalal.v2': false,
      'location.v2': E2E_LOCATION,
      favourites: ['nasi-lemak', 'teh-tarik'],
      passport: ['nasi-lemak'],
      [weatherKey]: {
        kind: 'hujan', temperature: 27, apparent: 28, humidity: 88, code: 63,
        fetchedAt: Date.now(), placeId: 'kuala-lumpur', source: 'cache',
      },
    });

    await context.setOffline(false);
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    // Seeded weather cache is used instead of a network call (also keeps this test network-independent).
    await expect(page.getByTestId('weather-widget')).toContainText('Cache Open-Meteo');
    await expect(page.getByTestId('weather-kind')).toHaveText('Hujan');

    // Manifest is linked, scoped to the subpath and lists installable icons that all resolve.
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(manifestHref).toBe('./manifest.webmanifest');
    const manifest = await page.evaluate(async () => {
      const response = await fetch('./manifest.webmanifest');
      return { status: response.status, body: await response.json() as { name: string; start_url: string; scope: string; display: string; icons: Array<{ src: string; sizes: string }> } };
    });
    expect(manifest.status).toBe(200);
    expect(manifest.body.name).toContain('MakanApaMY');
    expect(manifest.body.start_url).toBe('./');
    expect(manifest.body.scope).toBe('./');
    expect(manifest.body.display).toBe('standalone');
    expect(manifest.body.icons.length).toBeGreaterThanOrEqual(3);
    for (const icon of manifest.body.icons) {
      const status = await page.evaluate(async (src) => (await fetch(src)).status, icon.src);
      expect(status, `icon ${icon.src}`).toBe(200);
    }
    expect(await page.locator('link[rel="icon"][href="./favicon.svg"]').count()).toBeGreaterThanOrEqual(1);

    // Service worker becomes active, claims this page and stores the precache.
    await expect.poll(
      () => page.evaluate(async () => {
        if (!('serviceWorker' in navigator)) return 'unsupported';
        const registration = await navigator.serviceWorker.ready;
        return registration.active?.state ?? 'none';
      }),
      { timeout: 20_000, message: 'service worker should activate' },
    ).toBe('activated');
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 10_000 }).toBe(true);
    const registration = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return { scope: reg.scope, scriptURL: reg.active?.scriptURL ?? '' };
    });
    expect(registration.scope).toBe(`${new URL(page.url()).origin}/danexlab-makanapamy/`);
    expect(registration.scriptURL).toBe(`${new URL(page.url()).origin}/danexlab-makanapamy/sw.js`);
    const precache = await page.evaluate(async () => {
      const names = await caches.keys();
      let entries = 0;
      for (const name of names) {
        const cache = await caches.open(name);
        entries += (await cache.keys()).length;
      }
      return { names, entries };
    });
    expect(precache.names.some((name) => name.includes('workbox-precache'))).toBe(true);
    expect(precache.entries).toBeGreaterThan(100);

    // First online visit: roll a dish so the UI state is exercised before going offline.
    await roll(page);
    const dishName = await page.getByTestId('dish-name').textContent();
    expect(dishName?.trim().length).toBeGreaterThan(0);

    // Go fully offline and reload: the navigation is served by the service worker from the precache.
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('weather-widget')).toContainText('Cache Open-Meteo');
    await expect(page.getByText(/Anda sedang luar talian/).first()).toBeVisible();

    // Offline recommendation + locally precached image still works.
    await roll(page);
    await expect(page.getByTestId('recommendation-card')).toBeVisible();
    const imageOk = await page.evaluate(() => {
      const img = document.querySelector<HTMLImageElement>('[data-testid="recommendation-card"] img');
      return img ? img.complete && img.naturalWidth > 0 : false;
    });
    expect(imageOk).toBe(true);

    // Deep hash routes work offline after a full reload, with LocalStorage-backed pages intact.
    await page.goto('./#/katalog', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('catalog-grid').getByRole('article')).toHaveCount(24);
    await expect(page.getByTestId('catalog-results')).toContainText('24 daripada');

    await page.goto('./#/simpanan', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('fav-count')).toHaveText('2 hidangan disimpan');
    await expect(page.getByTestId('food-card-nasi-lemak')).toBeVisible();
    await expect(page.getByTestId('food-card-teh-tarik')).toBeVisible();

    await page.goto('./#/pasport', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('passport-tried-count')).toContainText('1/');

    await page.goto('./#/tentang', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Krisis kecil');

    // Nearby page works offline as a shell, but never presents stale nearby results as live.
    await page.goto('./#/berdekatan', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Nak makan dekat mana?' })).toBeVisible();
    await page.getByTestId('nearby-search').click();
    await expect(page.getByTestId('nearby-error')).toContainText('luar talian');
    await expect(page.getByTestId('nearby-list')).toHaveCount(0);

    // Back online: the offline notice disappears.
    await context.setOffline(false);
    await page.goto('./#/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByText(/Anda sedang luar talian/)).toHaveCount(0);
  });
});
