import { test, type Page, type Request } from '@playwright/test';
import { expect, expectNoHorizontalOverflow, gotoApp, stubApis, trackPage } from './helpers';

const OVERPASS_HOSTS = ['overpass-api.de', 'overpass.kumi.systems', 'maps.mail.ru'];

function trackOverpass(page: Page): Request[] {
  const requests: Request[] = [];
  page.on('request', (request) => {
    const host = new URL(request.url()).host;
    if (OVERPASS_HOSTS.includes(host)) requests.push(request);
  });
  return requests;
}

async function stubGeolocation(page: Page, mode: 'allowed' | 'denied'): Promise<void> {
  await page.addInitScript((innerMode) => {
    const geolocation = {
      getCurrentPosition(success: PositionCallback, error?: PositionErrorCallback | null) {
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

test.describe('Map — privacy gate, Overpass, fallbacks and geolocation', () => {
  test('never calls Overpass until asked, then searches, filters, caches, changes radius and area', async ({ page }) => {
    await stubApis(page);
    const overpass = trackOverpass(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/peta');

    // Before any click: no geolocation prompt, no Overpass request, honest local dish ideas only.
    await expect(page.getByTestId('map-controls')).toBeVisible();
    await expect(page.getByTestId('map-prompt')).toContainText('Belum ada carian.');
    const local = page.getByTestId('map-local-dishes');
    await expect(local).toContainText('Kalau anda di kawasan ini, cuba:');
    await expect(local).toContainText('bukan senarai kedai dan bukan hasil carian lokasi');
    expect(await local.getByRole('listitem').count()).toBeGreaterThanOrEqual(1);
    expect(overpass).toHaveLength(0);

    // Leaflet initialises lazily from local chunks and OSM tiles are fetched from the stubbed tile host.
    const canvas = page.getByTestId('map-canvas');
    await expect(canvas).toHaveClass(/leaflet-container/);
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1);
    await expect(page.locator('.map-pin-center')).toHaveCount(1);

    // Explicit search.
    await page.getByTestId('search-area').click();
    const results = page.getByTestId('map-results');
    await expect(results).toBeVisible();
    await expect(results).toContainText('2 tempat makan dijumpai');
    await expect(results).toContainText('Data live Overpass');
    const list = page.getByTestId('map-place-list');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(list).toContainText('Warung Nasi Lemak Ali');
    await expect(list).toContainText('Kopi Corner');
    expect(overpass).toHaveLength(1);
    expect(overpass[0]!.method()).toBe('POST');
    const body = decodeURIComponent(overpass[0]!.postData() ?? '');
    expect(body).toContain('(around:2000,3.14,101.69)');
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(3);

    // Kind filter works locally without another network call.
    const filters = results.getByRole('group');
    await filters.getByRole('button', { name: 'Kafe', exact: true }).click();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(list).toContainText('Kopi Corner');
    await expect(list).not.toContainText('Warung Nasi Lemak Ali');
    await expect(results).toContainText('1 tempat makan dijumpai');
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(2);
    await filters.getByRole('button', { name: 'Semua jenis' }).click();
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(3);

    // Repeating the same search inside the TTL is served from the local cache (labelled honestly).
    await page.getByTestId('search-area').click();
    await expect(results).toContainText('Data cache Overpass');
    expect(overpass).toHaveLength(1);

    // Radar change after a search re-queries once and updates the label.
    await page.getByLabel('Radius carian').selectOption('5000');
    await expect.poll(() => overpass.length).toBe(2);
    expect(decodeURIComponent(overpass[1]!.postData() ?? '')).toContain('(around:5000,3.14,101.69)');
    await expect(results).toContainText('Dalam radius 5 km di sekitar Kuala Lumpur');

    // Choosing another area clears stale results, updates local dish ideas and persists the choice.
    await page.getByRole('button', { name: 'Pulau Pinang' }).click();
    await expect(page.getByTestId('map-prompt')).toBeVisible();
    await expect(page.getByTestId('map-results')).toHaveCount(0);
    await expect(page.getByTestId('map-local-dishes')).toContainText('Pulau Pinang');
    expect(await page.evaluate(() => localStorage.getItem('danex.makanapamy.v1.map.lastArea'))).toBe(JSON.stringify('penang'));

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('map-local-dishes')).toContainText('Pulau Pinang');
    await expect(page.getByTestId('map-prompt')).toBeVisible();
    // Still no search after reload: privacy-by-default survives reloads.
    expect(overpass).toHaveLength(2);

    await expectNoHorizontalOverflow(page);
    expect(tracker.pageErrors).toEqual([]);
  });

  test('tries all three Overpass mirrors, shows a calm error, keeps local ideas, and retries on demand', async ({ page }) => {
    await stubApis(page, { overpass: 'fail' });
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-controls')).toBeVisible();

    await page.getByTestId('search-area').click();
    const error = page.getByTestId('map-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toContainText('Overpass tak dapat dihubungi buat masa ini.');
    await expect(error).toContainText('Pangkalan data Overpass awam kadang-kadang sibuk');
    expect(overpass.map((request) => new URL(request.url()).host)).toEqual(OVERPASS_HOSTS);
    await expect(page.getByTestId('map-results')).toHaveCount(0);
    // Local recipe ideas remain available with the honest non-search disclaimer.
    await expect(page.getByTestId('map-local-dishes')).toBeVisible();

    await error.getByRole('button', { name: 'Cuba lagi' }).click();
    await expect.poll(() => overpass.length).toBe(6);
    await expect(error).toContainText('Overpass tak dapat dihubungi buat masa ini.');
    await expect(page.getByTestId('map-results')).toHaveCount(0);
  });

  test('shows a no-results state when Overpass returns no named food places', async ({ page }) => {
    await stubApis(page, { overpass: 'empty' });
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-controls')).toBeVisible();
    await page.getByTestId('search-area').click();
    await expect(page.getByTestId('map-no-results')).toContainText('Tiada tempat makan dinamakan dalam radius ini.');
    await expect(page.getByTestId('map-results')).toContainText('0 tempat makan dijumpai');
    await expect(page.getByTestId('map-place-list')).toHaveCount(0);
    await expect(page.getByTestId('map-local-dishes')).toBeVisible();
  });

  test('reports offline state without calling Overpass, then recovers when back online', async ({ page, context }) => {
    await stubApis(page);
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-controls')).toBeVisible();

    await context.setOffline(true);
    await page.getByTestId('search-area').click();
    const error = page.getByTestId('map-error');
    await expect(error).toContainText('Anda sedang luar talian, jadi carian langsung tidak tersedia.');
    expect(overpass).toHaveLength(0);
    await expect(page.getByText(/Anda sedang luar talian/).first()).toBeVisible();

    await error.getByRole('button', { name: 'Cuba lagi' }).click();
    await expect(error).toContainText('Anda sedang luar talian');
    expect(overpass).toHaveLength(0);

    await context.setOffline(false);
    await page.getByTestId('search-area').click();
    await expect(page.getByTestId('map-results')).toContainText('2 tempat makan dijumpai');
    expect(overpass).toHaveLength(1);
    await expect(page.getByTestId('map-error')).toHaveCount(0);
  });

  test('explains a denied geolocation without searching, and manual searches still work', async ({ page }) => {
    await stubGeolocation(page, 'denied');
    await stubApis(page);
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-controls')).toBeVisible();
    expect(overpass).toHaveLength(0);

    await page.getByTestId('use-my-location').click();
    const geoError = page.getByTestId('geo-error');
    await expect(geoError).toBeVisible();
    await expect(geoError).toHaveAttribute('role', 'alert');
    await expect(geoError).toContainText('Kebenaran lokasi ditolak.');
    await expect(geoError).toContainText('Makan tetap perlu diteruskan.');
    expect(overpass).toHaveLength(0);
    await expect(page.getByTestId('map-results')).toHaveCount(0);

    await page.getByTestId('search-area').click();
    await expect(page.getByTestId('map-results')).toContainText('2 tempat makan dijumpai');
    await expect(page.getByTestId('map-results')).toContainText('Kuala Lumpur');
    expect(overpass).toHaveLength(1);
  });

  test('rounds coordinates before searching after explicit geolocation permission', async ({ page }) => {
    await stubGeolocation(page, 'allowed');
    await stubApis(page);
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-controls')).toBeVisible();
    expect(overpass).toHaveLength(0);

    await page.getByTestId('use-my-location').click();
    const results = page.getByTestId('map-results');
    await expect(results).toContainText('2 tempat makan dijumpai');
    await expect(results).toContainText('Lokasi anda (dibundarkan)');
    expect(overpass).toHaveLength(1);
    const body = decodeURIComponent(overpass[0]!.postData() ?? '');
    expect(body).toContain('(around:2000,3.14,101.69)');
    expect(body).not.toContain('3.139612');
    expect(body).not.toContain('101.686912');
    // Raw coordinates are not mapped to a state, so the local dish list is hidden.
    await expect(page.getByTestId('map-local-dishes')).toHaveCount(0);
    await expect(page.getByTestId('use-my-location')).toBeEnabled();
  });

  test('shows a calm tile-error notice while the place list keeps working', async ({ page }) => {
    await stubApis(page, { tiles: 'fail' });
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-canvas')).toHaveClass(/leaflet-container/);
    await expect(page.getByText('Sebahagian jubin peta gagal dimuatkan. Senarai kedai di sebelah masih boleh digunakan.')).toBeVisible();
    await page.getByTestId('search-area').click();
    await expect(page.getByTestId('map-results')).toContainText('2 tempat makan dijumpai');
    await expect(page.getByTestId('map-place-list').getByRole('listitem')).toHaveCount(2);
  });
});
