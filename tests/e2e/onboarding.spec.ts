import { test, type Page } from '@playwright/test';
import { expect, expectNoHorizontalOverflow, gotoApp, stubApis, trackPage } from './helpers';

const STORAGE_PREFIX = 'danex.makanapamy.v1.';

const readStored = <T,>(page: Page, key: string) =>
  page.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey) ?? 'null') as unknown, `${STORAGE_PREFIX}${key}`) as Promise<T | null>;

async function stubGeolocation(page: Page, mode: 'allowed' | 'denied' | 'spy'): Promise<void> {
  await page.addInitScript((innerMode) => {
    const w = window as unknown as { __geo_calls: number };
    w.__geo_calls = 0;
    const geolocation = {
      getCurrentPosition(success: PositionCallback, error?: PositionErrorCallback | null) {
        w.__geo_calls += 1;
        if (innerMode === 'spy') return; // never resolves; we only assert it was not called
        window.setTimeout(() => {
          if (innerMode === 'allowed') {
            success({
              coords: {
                latitude: 3.139612, longitude: 101.686912, accuracy: 20, altitude: null,
                altitudeAccuracy: null, heading: null, speed: null,
              },
              timestamp: Date.now(),
            } as GeolocationPosition);
          } else {
            error?.({
              code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3,
            } as GeolocationPositionError);
          }
        }, 10);
      },
    };
    Object.defineProperty(navigator, 'geolocation', { configurable: true, get: () => geolocation });
  }, mode);
}

test.describe('First-visit onboarding (location, then dietary preference)', () => {
  test('shows location then dietary steps without requesting geolocation, offers manual local list, stores completion and remembers it on reload', async ({ page }) => {
    await stubGeolocation(page, 'spy');
    await stubApis(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/', { onboarding: false });

    const onboarding = page.getByTestId('onboarding');
    await expect(onboarding).toBeVisible();
    await expect(onboarding).toHaveAttribute('data-step', '1');
    await expect(page.getByRole('heading', { level: 1, name: 'Kau dekat mana sekarang?' })).toBeVisible();
    await expect(page.getByTestId('hero-roll')).toHaveCount(0);
    // Location is never requested before the explicit action; no weather/Overpass/Nominatim calls happen.
    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(0);
    expect(tracker.requests.filter((url) => url.startsWith('https://overpass-api.de/') || url.startsWith('https://nominatim.openstreetmap.org/'))).toEqual([]);
    await expectNoHorizontalOverflow(page);

    // Manual selection is a local list only: no network call and no autocomplete.
    await page.getByTestId('onboarding-manual').selectOption('kuala-lumpur');
    await expect(page.getByTestId('onboarding-current')).toContainText('Kuala Lumpur');
    expect(tracker.requests.filter((url) => url.startsWith('https://nominatim.openstreetmap.org/'))).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(0);

    await page.getByTestId('onboarding-location-continue').click();
    await expect(onboarding).toHaveAttribute('data-step', '2');
    await expect(page.getByRole('heading', { level: 1, name: 'Pilihan makanan kau?' })).toBeVisible();
    // No preference is preselected; finish stays disabled until the user chooses.
    await expect(page.getByTestId('onboarding-finish')).toBeDisabled();
    await expect(page.getByTestId('onboarding-diet-halal')).not.toBeChecked();
    await expect(page.getByTestId('onboarding-diet-non_halal')).not.toBeChecked();
    await expect(page.getByTestId('onboarding-diet-all')).not.toBeChecked();
    await expect(page.getByTestId('onboarding-allow-reported')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    // Choosing Halal reveals the explicit community-reported opt-in; it is off by default.
    await page.getByTestId('onboarding-diet-halal').check();
    const allowReported = page.getByTestId('onboarding-allow-reported');
    await expect(allowReported).toBeVisible();
    await expect(allowReported).not.toBeChecked();
    await expect(page.getByTestId('onboarding-finish')).toBeEnabled();
    await expect(page.locator('body')).toContainText('Tiada tempat dengan status halal disahkan');
    await page.getByTestId('onboarding-finish').click();

    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await expect(page.getByTestId('location-chip')).toContainText('Kuala Lumpur');
    await expect(page.getByTestId('home-diet-halal')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(0);

    expect(await readStored<{ completed: boolean; version: number }>(page, 'onboarding.v2')).toMatchObject({ completed: true, version: 2 });
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('halal');
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(false);
    expect(await readStored<{ source: string; label: string; lat: number; lon: number; locationId: string }>(page, 'location.v2')).toMatchObject({
      source: 'manual', label: 'Kuala Lumpur', lat: 3.14, lon: 101.69, locationId: 'kuala-lumpur',
    });

    // Returning users skip onboarding entirely.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await expect(page.getByTestId('home-diet-halal')).toHaveAttribute('aria-pressed', 'true');
  });

  test('allows continuing without a location and still completes onboarding', async ({ page }) => {
    await stubGeolocation(page, 'spy');
    await stubApis(page);
    await gotoApp(page, '#/', { onboarding: false });
    await expect(page.getByTestId('onboarding')).toBeVisible();

    await page.getByTestId('onboarding-location-continue').click();
    await page.getByTestId('onboarding-diet-all').check();
    await expect(page.getByTestId('onboarding-allow-reported')).toHaveCount(0);
    await page.getByTestId('onboarding-finish').click();

    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('location-chip')).toContainText('Tiada lokasi');
    await expect(page.getByTestId('home-diet-all')).toHaveAttribute('aria-pressed', 'true');
    expect(await readStored<unknown>(page, 'location.v2')).toBeNull();
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('all');

    // Without a location, place mode asks for one instead of guessing.
    await page.getByTestId('mode-place').click();
    await expect(page.getByTestId('home-location-toggle')).toHaveAttribute('aria-expanded', 'false');
    await page.getByTestId('hero-roll').click();
    await expect(page.getByTestId('home-location-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('place-card')).toHaveCount(0);
  });

  test('requests geolocation only after explicit click, sends rounded coordinates to Nominatim, and stores the coarse result', async ({ page }) => {
    await stubGeolocation(page, 'allowed');
    await stubApis(page);
    const geocodeRequests: string[] = [];
    await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, async (route) => {
      geocodeRequests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ address: { suburb: 'Bukit Bintang', state: 'Wilayah Persekutuan Kuala Lumpur' } }),
      });
    });
    await gotoApp(page, '#/', { onboarding: false });

    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(0);
    expect(geocodeRequests).toEqual([]);

    await page.getByTestId('onboarding-gps').click();
    await expect.poll(() => geocodeRequests.length, { message: 'Nominatim reverse geocode should be called once after the GPS fix' }).toBe(1);
    await expect(page.getByTestId('onboarding-current')).toContainText('Bukit Bintang');
    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(1);
    expect(geocodeRequests).toHaveLength(1);
    expect(geocodeRequests[0]).toContain('lat=3.14');
    expect(geocodeRequests[0]).toContain('lon=101.69');
    expect(geocodeRequests[0]).not.toContain('3.139612');
    expect(geocodeRequests[0]).not.toContain('101.686912');

    await page.getByTestId('onboarding-location-continue').click();
    await page.getByTestId('onboarding-diet-all').check();
    await page.getByTestId('onboarding-finish').click();
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('location-chip')).toContainText('Bukit Bintang');
    await expect(page.getByTestId('home-diet-all')).toHaveAttribute('aria-pressed', 'true');

    // Stored location is coarse; raw GPS precision is never persisted or displayed.
    const stored = await readStored<{ source: string; label: string; lat: number; lon: number; accuracyM?: number }>(page, 'location.v2');
    expect(stored).toMatchObject({ source: 'gps', label: 'Bukit Bintang, Wilayah Persekutuan Kuala Lumpur', lat: 3.14, lon: 101.69, accuracyM: 20 });
    expect(await page.evaluate(() => localStorage.getItem('danex.makanapamy.v1.location.v2'))).not.toContain('3.139612');
    // No LocalStorage entry at all may contain the precise fix.
    const allStorage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    expect(allStorage).not.toContain('3.139612');
    expect(allStorage).not.toContain('101.686912');

    // The precise fix stays in memory for distance calculations. The chosen stub place
    // (3.14, 101.687) is ~40 m from the precise origin (3.139612, 101.686912) but ~340 m from the
    // stored coarse centre (3.14, 101.69), so seeing "40 m" proves the in-memory origin is used.
    await page.getByTestId('mode-place').click();
    await page.getByTestId('hero-roll').click();
    const card = page.getByTestId('place-card');
    await expect(card).toBeVisible();
    await expect(card.getByTestId('place-distance')).toContainText('40 m');
    // Directions point to the public establishment's exact OSM coordinates, never the user's
    // precise GPS fix (the user's coordinates remain in memory only and never enter links).
    const directions = decodeURIComponent((await card.getByTestId('place-directions').getAttribute('href')) ?? '');
    expect(directions).toBe('https://www.google.com/maps/dir/?api=1&destination=3.14,101.687');
    expect(directions).not.toContain('3.139612');
    expect(directions).not.toContain('101.686912');
    const overpassBody = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    expect(overpassBody).not.toContain('3.139612');
    expect(overpassBody).not.toContain('101.686912');
  });

  test('shows an honest error when geolocation is denied and still allows manual selection or skipping', async ({ page }) => {
    await stubGeolocation(page, 'denied');
    await stubApis(page);
    await gotoApp(page, '#/', { onboarding: false });

    await page.getByTestId('onboarding-gps').click();
    const alert = page.getByTestId('onboarding-error');
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute('role', 'alert');
    await expect(alert).toHaveAttribute('data-error', 'denied');
    await expect(alert).toContainText('Kebenaran lokasi ditolak.');
    await expect(alert).toContainText('Pilih lokasi manual atau teruskan tanpa lokasi');

    // Continue without location still works after a denial.
    await page.getByTestId('onboarding-clear').click();
    await expect(page.getByTestId('onboarding-current')).toHaveCount(0);
    await page.getByTestId('onboarding-location-continue').click();
    await page.getByTestId('onboarding-diet-non_halal').check();
    await page.getByTestId('onboarding-finish').click();
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('location-chip')).toContainText('Tiada lokasi');
    expect(await readStored<unknown>(page, 'location.v2')).toBeNull();
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('non_halal');
  });
});
