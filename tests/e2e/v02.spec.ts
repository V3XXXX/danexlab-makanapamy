import { test, type Page, type Request } from '@playwright/test';
import {
  displayedDish, E2E_LOCATION, expect, expectNoHorizontalOverflow, gotoApp, nearbyOverpassBody, roll, seedStorage,
  stubApis,
} from './helpers';

const STORAGE_PREFIX = 'danex.makanapamy.v1.';

const readStored = <T,>(page: Page, key: string) =>
  page.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey) ?? 'null') as unknown, `${STORAGE_PREFIX}${key}`) as Promise<T | null>;

function trackOverpass(page: Page): Request[] {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('https://overpass-api.de/')) requests.push(request);
  });
  return requests;
}

function overpassQuery(request: Request | undefined): string {
  return decodeURIComponent(request?.postData() ?? '');
}

test.describe('Home v0.2 — dietary preference, budget bands and cuisine discovery', () => {
  test('Halal and Non-Halal are hard dish filters, reset stale results, persist and never relax', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();

    // Default preference is All; the community-reported opt-in only appears in Halal mode.
    await expect(page.getByTestId('home-diet-all')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('home-allow-reported')).toHaveCount(0);

    await page.getByTestId('home-diet-halal').click();
    await expect(page.getByTestId('home-diet-halal')).toHaveAttribute('aria-pressed', 'true');
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('halal');
    const allowReported = page.getByTestId('home-allow-reported');
    await expect(allowReported).toBeVisible();
    await expect(allowReported).not.toBeChecked();
    await expect(page.locator('body')).toContainText('halal.gov.my');

    await roll(page);
    let food = await displayedDish(page);
    expect(food.halalGuidance).toBe('no_non_halal_ingredients');
    await expect(page.getByTestId('dish-halal-guidance')).toBeVisible();
    // Google Maps search is a generic lookup, never presented as official halal certification.
    await expect(page.getByTestId('halal-gmaps-note')).toContainText('bukan pensijilan halal rasmi');

    // Opting into community-reported tags is allowed only in Halal mode and is persisted.
    await allowReported.check();
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(true);
    // Changing the preference invalidates the shown dish (nothing stale on screen).
    await expect(page.getByTestId('recommendation-card')).toHaveCount(0);
    await page.getByTestId('home-diet-non_halal').click();
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('non_halal');
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(false);
    await expect(page.getByTestId('home-allow-reported')).toHaveCount(0);
    await expect(page.getByTestId('recommendation-card')).toHaveCount(0);

    await roll(page);
    food = await displayedDish(page);
    expect(food.halalGuidance).toBe('contains_non_halal');
    expect(food.dietary.some((tag) => ['contains-pork', 'contains-wild-boar', 'contains-alcohol'].includes(tag))).toBe(true);

    await page.getByTestId('home-diet-all').click();
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('all');
    await roll(page);
    food = await displayedDish(page);
    expect(['contains_non_halal', 'no_non_halal_ingredients', 'variable', 'unknown']).toContain(food.halalGuidance);
  });

  test('budget bands and cuisine discovery filter the catalogue with one CTA and reset results on change', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('budget-free')).toHaveAttribute('aria-pressed', 'true');
    for (const band of ['under5', '5to10', '10to20', '20to40', 'free']) {
      await expect(page.getByTestId(`budget-${band}`)).toBeVisible();
    }
    await expect(page.locator('body')).toContainText('Anggaran makanan sahaja');

    await page.getByTestId('budget-under5').click();
    await expect(page.getByTestId('budget-under5')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    let food = await displayedDish(page);
    expect(food.priceMin).toBeLessThanOrEqual(5);

    await page.getByTestId('budget-20to40').click();
    await expect(page.getByTestId('recommendation-card')).toHaveCount(0);
    await roll(page);
    food = await displayedDish(page);
    expect(food.priceMin).toBeLessThanOrEqual(40);
    expect(food.priceMax).toBeGreaterThanOrEqual(20);

    await page.getByTestId('budget-free').click();
    await page.getByTestId('cuisine-japanese').click();
    await expect(page.getByTestId('cuisine-japanese')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    food = await displayedDish(page);
    expect(food.cuisine).toBe('japanese');

    // Tapping the active cuisine chip clears it.
    await page.getByTestId('cuisine-japanese').click();
    await expect(page.getByTestId('cuisine-japanese')).toHaveAttribute('aria-pressed', 'false');
    await roll(page);
    food = await displayedDish(page);
    expect(food.id.length).toBeGreaterThan(0);
  });

  test('dish Google Maps search link is location-aware with a location and falls back to Malaysia without one', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await roll(page);
    const food = await displayedDish(page);
    const gmaps = page.getByTestId('dish-gmaps-search');
    const href = decodeURIComponent((await gmaps.getAttribute('href')) ?? '');
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(href).toContain(food.nameMs);
    expect(href).toContain('near 3.14,101.69');
    expect(href).not.toMatch(/key=|token/i);
    await expect(gmaps).toHaveAttribute('target', '_blank');
    await expect(page.getByTestId('dish-gmaps-nearby')).toHaveAttribute('href', await gmaps.getAttribute('href') ?? '');
  });

  test('without a stored location the dish Google Maps link uses a Malaysia-scoped fallback', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/', { location: false });
    await expect(page.getByTestId('location-chip')).toContainText('Tiada lokasi');
    await roll(page);
    const food = await displayedDish(page);
    const href = decodeURIComponent((await page.getByTestId('dish-gmaps-search').getAttribute('href')) ?? '');
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(href).toContain(food.nameMs);
    expect(href).toMatch(/ Malaysia$/);
    expect(href).not.toContain('near ');
  });
});

test.describe('Home v0.2 — place mode (real Overpass establishments)', () => {
  test('finds a nearby place, shows honest metadata, official Google Maps directions/search, saves it and calls the single endpoint', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/');

    // No Overpass call before the user asks; dish mode never calls Overpass.
    expect(overpass).toHaveLength(0);
    await page.getByTestId('mode-place').click();
    await expect(page.getByTestId('mode-place')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('radius-3000')).toHaveAttribute('aria-pressed', 'true');
    for (const radius of [1000, 3000, 5000, 10000]) {
      await expect(page.getByTestId(`radius-${radius}`)).toBeVisible();
    }
    // Dish-only controls are hidden in place mode.
    await expect(page.getByTestId('budget-free')).toHaveCount(0);
    await expect(page.getByTestId('cuisine-discovery')).toHaveCount(0);
    expect(overpass).toHaveLength(0);

    await page.getByTestId('hero-roll').click();
    const card = page.getByTestId('place-card');
    await expect(card).toBeVisible();
    await expect(card.getByTestId('place-distance')).toContainText('≈');
    await expect(card.getByTestId('place-dietary-status')).toBeVisible();
    // Recipe budget is never claimed for establishments.
    await expect(card.getByTestId('place-budget-note')).toContainText('Harga menu tiada');
    await expect(card.getByTestId('place-budget-note')).toContainText('bukan jarak memandu');

    // Official Google Maps URLs only; no API key. Directions point to the establishment's
    // original public coordinates from OSM (not rounded to 2 d.p., never the user's GPS).
    const exactCoordsById: Record<string, string> = {
      'node/201': '3.1405,101.687',
      'node/202': '3.141,101.688',
      'node/203': '3.142,101.689',
      'node/204': '3.143,101.69',
    };
    const chosenId = (await card.getAttribute('data-place-id')) ?? '';
    expect(exactCoordsById[chosenId]).toBeTruthy();
    const directions = decodeURIComponent((await card.getByTestId('place-directions').getAttribute('href')) ?? '');
    expect(directions).toBe(`https://www.google.com/maps/dir/?api=1&destination=${exactCoordsById[chosenId]}`);
    await expect(card.getByTestId('place-directions')).toHaveAttribute('target', '_blank');
    const search = decodeURIComponent((await card.getByTestId('place-gmaps-search').getAttribute('href')) ?? '');
    expect(search).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(search).toContain('near 3.14,101.69');
    expect(search).not.toMatch(/key=|token/i);
    await expect(card.getByTestId('place-osm-link')).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\//);
    // 4 eligible places is plenty; the Google Maps fallback strip is only for thin results.
    await expect(page.getByTestId('place-gmaps-more')).toHaveCount(0);

    // Four results, single POST endpoint, bounded around query on the stored coarse location.
    expect(overpass).toHaveLength(1);
    expect(new URL(overpass[0]!.url()).host).toBe('overpass-api.de');
    expect(overpass[0]!.method()).toBe('POST');
    expect(overpassQuery(overpass[0])).toContain('(around:3000,3.14,101.69)');

    // Save persists locally.
    await card.getByTestId('place-save').click();
    await expect(card.getByTestId('place-save')).toHaveAttribute('aria-pressed', 'true');
    const saved = await readStored<Array<{ name: string; dietaryStatus: string; lat: number; lon: number }>>(page, 'savedPlaces.v2');
    expect(saved).toHaveLength(1);
    expect(saved?.[0]?.lat).toBeCloseTo(3.14, 1);

    // "Try another place" picks a different establishment from the cached result set.
    const firstName = await card.locator('h3').textContent();
    await card.getByTestId('place-another').click();
    await expect(card).toBeVisible();
    await expect.poll(async () => card.locator('h3').textContent()).not.toBe(firstName);
    expect(overpass).toHaveLength(1);
  });

  test('Halal mode excludes reported, unknown and non-halal places until explicit opt-in and offers a Google Maps fallback', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    await gotoApp(page, '#/', { preference: 'halal', allowReportedHalal: false });

    await expect(page.getByTestId('home-allow-reported')).not.toBeChecked();
    await page.getByTestId('mode-place').click();
    await page.getByTestId('hero-roll').click();

    const empty = page.getByTestId('place-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Tiada tempat dengan pengesahan halal rasmi');
    const fallback = empty.getByTestId('place-gmaps-fallback');
    const fallbackHref = decodeURIComponent((await fallback.getAttribute('href')) ?? '');
    expect(fallbackHref).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(fallbackHref).toContain('restoran near 3.14,101.69');
    expect(fallbackHref.toLowerCase()).not.toContain('halal');
    await expect(fallback).toHaveAttribute('target', '_blank');
    // Google Maps search is a generic restaurant lookup, explicitly not halal certification.
    await expect(empty.getByTestId('halal-gmaps-note')).toContainText('bukan pensijilan halal rasmi');
    // Honest official fallback: JAKIM directory link is present and opens in a new tab.
    await expect(empty.getByTestId('place-jakim-link')).toHaveAttribute('href', 'https://www.halal.gov.my/');
    await expect(empty.getByTestId('place-jakim-link')).toHaveAttribute('target', '_blank');
    await expect(empty).toContainText('Tiada pensijilan halal rasmi disimpan');

    // Explicit opt-in reveals community-reported OSM halal tags only; unknown and non-halal stay excluded.
    await empty.getByTestId('place-allow-reported').click();
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(true);
    await expect(page.getByTestId('place-empty')).toHaveCount(0);
    await page.getByTestId('hero-roll').click();
    const card = page.getByTestId('place-card');
    await expect(card).toBeVisible();
    await expect(card.getByTestId('place-dietary-status')).toHaveAttribute('data-status', 'reported_halal');
    await expect(card).not.toContainText("McDonald's");
    await expect(card).not.toContainText('Kopi Corner');
    // OSM tags are never presented as official certification.
    await expect(card).toContainText('bukan pensijilan');
    await expect(page.getByTestId('halal-gmaps-note')).toContainText('bukan pensijilan halal rasmi');
    // Only 2 eligible places remain, so the Google Maps extra option is shown.
    await expect(page.getByTestId('place-gmaps-more')).toBeVisible();
    expect(decodeURIComponent((await page.getByTestId('place-gmaps-more').getAttribute('href')) ?? '')).toContain('restoran near 3.14,101.69');
  });

  test('Non-Halal mode shows only explicitly non-halal places and never treats unknown as non-halal', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    await gotoApp(page, '#/', { preference: 'non_halal' });
    await page.getByTestId('mode-place').click();
    await page.getByTestId('hero-roll').click();
    const card = page.getByTestId('place-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText("McDonald's Bukit Bintang");
    await expect(card.getByTestId('place-dietary-status')).toHaveAttribute('data-status', 'non_halal');
    await expect(card).not.toContainText('Kopi Corner');
    await expect(card).not.toContainText('KFC');
    await expect(card).toContainText('diet:halal=no');
  });

  test('when Overpass fails it shows a calm error with Google Maps fallback and retries only on demand', async ({ page }) => {
    await stubApis(page, { overpass: 'fail' });
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/');
    await page.getByTestId('mode-place').click();
    await page.getByTestId('hero-roll').click();

    const error = page.getByTestId('place-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toContainText('Tidak dapat mendapatkan tempat berdekatan');
    const fallback = error.getByTestId('place-gmaps-fallback');
    const href = decodeURIComponent((await fallback.getAttribute('href')) ?? '');
    expect(href).toContain('restoran near 3.14,101.69');
    await expect(fallback).toHaveAttribute('target', '_blank');

    // Single endpoint: one request, no automatic mirror rotation.
    expect(overpass).toHaveLength(1);
    expect(new URL(overpass[0]!.url()).host).toBe('overpass-api.de');
    await expect(page.getByTestId('place-card')).toHaveCount(0);

    await error.getByTestId('place-retry').click();
    await expect.poll(() => overpass.length).toBe(2);
    await expect(page.getByTestId('place-error')).toBeVisible();
  });

  test('place mode without a location asks the user to choose one instead of guessing', async ({ page }) => {
    const overpass = trackOverpass(page);
    await stubApis(page);
    await gotoApp(page, '#/', { location: false });
    await page.getByTestId('mode-place').click();
    await page.getByTestId('hero-roll').click();
    await expect(page.getByTestId('home-location-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('home-location-gps')).toBeVisible();
    await expect(page.getByTestId('home-location-manual')).toBeVisible();
    await expect(page.getByTestId('place-card')).toHaveCount(0);
    expect(overpass).toHaveLength(0);
  });
});

test.describe('Nearby page (/berdekatan) — real establishment discovery', () => {
  test('never fetches on mount, searches on demand, filters/sorts locally and invalidates on radius or location change', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/berdekatan');

    await expect(page.getByRole('heading', { level: 1, name: 'Nak makan dekat mana?' })).toBeVisible();
    await expect(page.getByTestId('nearby-location')).toHaveText('Kuala Lumpur');
    await expect(page.getByTestId('nearby-radius-3000')).toHaveAttribute('aria-pressed', 'true');
    expect(overpass).toHaveLength(0);
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('nearby-search').click();
    const list = page.getByTestId('nearby-list');
    await expect(list).toBeVisible();
    await expect(list.getByTestId('place-card')).toHaveCount(4);
    await expect(page.getByTestId('nearby-count')).toContainText('4 tempat dalam 3 km');
    await expect(page.getByTestId('nearby-source')).toContainText('Live Overpass');
    expect(overpass).toHaveLength(1);
    expect(overpassQuery(overpass[0])).toContain('(around:3000,3.14,101.69)');

    // Default sort is recommended; sorting locally does not refetch.
    await page.getByTestId('nearby-sort').selectOption('nearest');
    const items = list.getByRole('listitem');
    await expect(items.first()).toContainText("McDonald's Bukit Bintang");
    expect(overpass).toHaveLength(1);

    // Kind filter narrows locally.
    await page.getByTestId('nearby-kind').selectOption('fast_food');
    await expect(list.getByTestId('place-card')).toHaveCount(2);
    await expect(page.getByTestId('nearby-count')).toContainText('2 tempat dalam 3 km');
    await page.getByTestId('nearby-kind').selectOption('all');

    // Cuisine text matches actual OSM cuisine/name/kind only.
    await page.getByTestId('nearby-cuisine').fill('japanese');
    await expect(list.getByTestId('place-card')).toHaveCount(1);
    await expect(list).toContainText('Sushi Zen');
    await page.getByTestId('nearby-cuisine').fill('');

    // Dietary status badges stay visible in All mode and come from OSM tags, never inference.
    await expect(list.getByTestId('place-dietary-status')).toHaveCount(4);
    const statuses = await list.getByTestId('place-dietary-status').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-status')));
    expect(statuses.sort()).toEqual(['non_halal', 'reported_halal', 'reported_halal', 'unknown']);

    // Changing radius invalidates old results; nothing stale is shown as current until a new search.
    await page.getByTestId('nearby-radius-5000').click();
    await expect(list).toHaveCount(0);
    await expect(page.getByTestId('nearby-count')).toHaveCount(0);
    await page.getByTestId('nearby-search').click();
    await expect(list).toBeVisible();
    expect(overpass).toHaveLength(2);
    expect(overpassQuery(overpass[1])).toContain('(around:5000,3.14,101.69)');
    await expect(page.getByTestId('nearby-count')).toContainText('4 tempat dalam 5 km');

    // Changing location also clears results and uses the new coarse coordinates.
    await page.getByTestId('nearby-change-location').click();
    await page.getByTestId('nearby-location-manual').selectOption('george-town');
    await expect(list).toHaveCount(0);
    await expect(page.getByTestId('nearby-location')).toHaveText('George Town');
    expect(await readStored<{ label: string; lat: number; lon: number }>(page, 'location.v2')).toMatchObject({
      label: 'George Town', lat: 5.41, lon: 100.33,
    });
    await page.getByTestId('nearby-search').click();
    // The stub returns Kuala Lumpur places, which are outside 5 km of George Town: honest empty state.
    await expect(page.getByTestId('nearby-empty')).toBeVisible();
    await expect(list).toHaveCount(0);
    await expect(page.getByTestId('nearby-count')).toContainText('0 tempat dalam 5 km');
    expect(overpass).toHaveLength(3);
    expect(overpassQuery(overpass[2])).toContain('(around:5000,5.41,100.33)');
  });

  test('Halal mode explains limited OSM data, offers Google Maps fallback, and includes reported tags only after opt-in', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    await gotoApp(page, '#/berdekatan', { preference: 'halal', allowReportedHalal: false });

    const allow = page.getByTestId('nearby-allow-reported');
    await expect(allow).toBeVisible();
    await expect(allow).not.toBeChecked();
    await page.getByTestId('nearby-search').click();

    const empty = page.getByTestId('nearby-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Tiada tempat dengan pengesahan halal rasmi');
    const fallback = empty.getByTestId('nearby-gmaps-fallback');
    const href = decodeURIComponent((await fallback.getAttribute('href')) ?? '');
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(href).toContain('restaurant near 3.14,101.69');
    expect(href.toLowerCase()).not.toContain('halal');
    await expect(fallback).toHaveAttribute('target', '_blank');
    // Google Maps search results are never presented as official halal certification.
    await expect(empty.getByTestId('nearby-halal-gmaps-note')).toContainText('bukan pensijilan halal rasmi');
    await expect(empty.getByTestId('nearby-jakim-link')).toHaveAttribute('href', 'https://www.halal.gov.my/');
    await expect(empty.getByTestId('nearby-jakim-link')).toHaveAttribute('target', '_blank');

    await empty.getByTestId('nearby-allow-reported-empty').click();
    const list = page.getByTestId('nearby-list');
    await expect(list).toBeVisible();
    await expect(page.getByTestId('nearby-halal-gmaps-note')).toContainText('bukan pensijilan halal rasmi');
    const cards = list.getByTestId('place-card');
    await expect(cards).toHaveCount(2);
    for (const status of await cards.getByTestId('place-dietary-status').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-status')))) {
      expect(status).toBe('reported_halal');
    }
    await expect(list).not.toContainText("McDonald's");
    await expect(list).not.toContainText('Kopi Corner');
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(true);
  });

  test('Non-Halal mode returns only places explicitly tagged non-halal', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    await gotoApp(page, '#/berdekatan', { preference: 'non_halal' });
    await page.getByTestId('nearby-search').click();
    const cards = page.getByTestId('nearby-list').getByTestId('place-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("McDonald's Bukit Bintang");
    await expect(cards.first().getByTestId('place-dietary-status')).toHaveAttribute('data-status', 'non_halal');
  });

  test('empty OSM result explains and offers a location-aware Google Maps search', async ({ page }) => {
    await stubApis(page, { overpass: 'empty' });
    await gotoApp(page, '#/berdekatan');
    await page.getByTestId('nearby-search').click();
    const empty = page.getByTestId('nearby-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Tiada tempat sepadan');
    const href = decodeURIComponent((await empty.getByTestId('nearby-gmaps-fallback').getAttribute('href')) ?? '');
    expect(href).toContain('restaurant near 3.14,101.69');
    await expect(page.getByTestId('nearby-list')).toHaveCount(0);
    await expect(page.getByTestId('nearby-count')).toContainText('0 tempat dalam 3 km');
  });

  test('Overpass failure shows a calm error, Google Maps fallback, single endpoint and manual retry', async ({ page }) => {
    await stubApis(page, { overpass: 'fail' });
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/berdekatan');
    await page.getByTestId('nearby-search').click();

    const error = page.getByTestId('nearby-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toContainText('Tidak dapat mendapatkan tempat berdekatan');
    const href = decodeURIComponent((await error.getByTestId('nearby-gmaps-fallback').getAttribute('href')) ?? '');
    expect(href).toContain('restaurant near 3.14,101.69');
    expect(overpass).toHaveLength(1);
    expect(new URL(overpass[0]!.url()).host).toBe('overpass-api.de');
    await expect(page.getByTestId('nearby-list')).toHaveCount(0);

    await error.getByTestId('nearby-retry').click();
    await expect.poll(() => overpass.length).toBe(2);
    await expect(page.getByTestId('nearby-error')).toBeVisible();
  });

  test('offline search reports offline without calling the network and never shows cached results as live', async ({ page, context }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    const overpass = trackOverpass(page);
    await gotoApp(page, '#/berdekatan');

    // Warm the local cache with a real online search.
    await page.getByTestId('nearby-search').click();
    const list = page.getByTestId('nearby-list');
    await expect(list).toBeVisible();
    expect(overpass).toHaveLength(1);

    // Going offline and forcing a refresh must not present the cached list as live.
    await context.setOffline(true);
    await expect(page.getByText(/Anda sedang luar talian/).first()).toBeVisible();
    await page.getByTestId('nearby-refresh').click();
    await expect(page.getByText('Hasil ini daripada cache lama, bukan data langsung.')).toBeVisible();
    await expect(page.getByTestId('nearby-source')).toContainText('Cache');
    await expect(page.getByTestId('nearby-source')).toContainText('cache lama');
    await expect(page.getByTestId('nearby-source')).not.toContainText('Live Overpass');
    expect(overpass).toHaveLength(1);

    // Fresh offline page with a radius that has no cached result: refused locally with no network request.
    await page.goto('#/berdekatan', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('nearby-radius-1000').click();
    await page.getByTestId('nearby-search').click();
    const error = page.getByTestId('nearby-error');
    await expect(error).toBeVisible();
    await expect(error).toContainText('luar talian');
    await expect(page.getByTestId('nearby-list')).toHaveCount(0);
    expect(overpass).toHaveLength(1);

    await context.setOffline(false);
    await page.getByTestId('nearby-retry').click();
    await expect(page.getByTestId('nearby-list')).toBeVisible();
    await expect(page.getByTestId('nearby-list').getByTestId('place-card')).toHaveCount(4);
    expect(overpass).toHaveLength(2);
  });

  test('saving a place persists locally and exposes official directions, search and OSM links', async ({ page }) => {
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    await gotoApp(page, '#/berdekatan');
    await page.getByTestId('nearby-search').click();
    const first = page.getByTestId('nearby-list').getByTestId('place-card').first();
    await expect(first).toBeVisible();

    // Directions preserve the establishment's original public OSM coordinates (not a 2-dp-rounded
    // destination). The default "recommended" sort may choose any fixture place, so map by id.
    const exactCoordsById: Record<string, string> = {
      'node/201': '3.1405,101.687',
      'node/202': '3.141,101.688',
      'node/203': '3.142,101.689',
      'node/204': '3.143,101.69',
    };
    const firstId = (await first.getAttribute('data-place-id')) ?? '';
    expect(exactCoordsById[firstId]).toBeTruthy();
    const directions = decodeURIComponent((await first.getByTestId('place-directions').getAttribute('href')) ?? '');
    expect(directions).toBe(`https://www.google.com/maps/dir/?api=1&destination=${exactCoordsById[firstId]}`);
    expect(directions).not.toBe('https://www.google.com/maps/dir/?api=1&destination=3.14,101.69');
    await expect(first.getByTestId('place-directions')).toHaveAttribute('target', '_blank');
    const search = decodeURIComponent((await first.getByTestId('place-gmaps-search').getAttribute('href')) ?? '');
    expect(search).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    await expect(first.getByTestId('place-osm-link')).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\//);

    await first.getByTestId('place-save').click();
    await expect(first.getByTestId('place-save')).toHaveAttribute('aria-pressed', 'true');
    const saved = await readStored<Array<{ name: string; dietaryStatus: string }>>(page, 'savedPlaces.v2');
    expect(saved).toHaveLength(1);
    // Persisted across reload (seeded init script does not overwrite existing storage).
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('nearby-search')).toBeVisible();
    const persisted = await readStored<unknown[]>(page, 'savedPlaces.v2');
    expect(persisted).toHaveLength(1);

    await page.getByTestId('nearby-search').click();
    const reloadedFirst = page.getByTestId('nearby-list').getByTestId('place-card').first();
    await expect(reloadedFirst.getByTestId('place-save')).toHaveAttribute('aria-pressed', 'true');
    await reloadedFirst.getByTestId('place-save').click();
    await expect(reloadedFirst.getByTestId('place-save')).toHaveAttribute('aria-pressed', 'false');
    expect(await readStored<unknown[]>(page, 'savedPlaces.v2')).toEqual([]);
  });
});

test.describe('Settings (/tetapan) — location, dietary preference and local data', () => {
  test('changes dietary preference and reported opt-in, changes location, clears local data and resets onboarding after confirmation', async ({ page }) => {
    await stubApis(page);
    await seedStorage(page, {
      favourites: ['nasi-lemak', 'teh-tarik'],
      passport: ['nasi-lemak'],
      'savedPlaces.v2': [
        { id: 'node/201', name: 'KFC Bukit Bintang', kind: 'fast_food', lat: 3.14, lon: 101.69, dietaryStatus: 'reported_halal', savedAt: 1_700_000_000_000 },
      ],
    });
    await gotoApp(page, '#/tetapan');

    await expect(page.getByRole('heading', { level: 1, name: 'Tetapan' })).toBeVisible();
    await expect(page.getByTestId('settings-location')).toHaveText('Kuala Lumpur');
    await expect(page.getByTestId('settings-diet-all')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-allow-reported')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    // Dietary preference.
    await page.getByTestId('settings-diet-halal').click();
    await expect(page.getByTestId('settings-diet-halal')).toHaveAttribute('aria-pressed', 'true');
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('halal');
    const allow = page.getByTestId('settings-allow-reported');
    await expect(allow).toBeVisible();
    await expect(allow).not.toBeChecked();
    await allow.check();
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(true);

    await page.getByTestId('settings-diet-non_halal').click();
    expect(await readStored<string>(page, 'dietaryPreference.v2')).toBe('non_halal');
    expect(await readStored<boolean>(page, 'allowReportedHalal.v2')).toBe(false);
    await expect(page.getByTestId('settings-allow-reported')).toHaveCount(0);

    // Location: manual selection updates the stored coarse location and the header chip.
    await page.getByTestId('settings-change-location').click();
    await page.getByTestId('settings-location-manual').selectOption('george-town');
    await expect(page.getByTestId('settings-location')).toHaveText('George Town');
    expect(await readStored<{ label: string; lat: number; lon: number; source: string }>(page, 'location.v2')).toMatchObject({
      label: 'George Town', lat: 5.41, lon: 100.33, source: 'manual',
    });
    await expect(page.getByTestId('location-chip')).toContainText('George Town');

    // Local data clear actions.
    await expect(page.locator('body')).toContainText('2 disimpan');
    await page.getByTestId('settings-clear-foods').click();
    expect(await readStored<unknown[]>(page, 'favourites')).toEqual([]);
    expect(await readStored<unknown[]>(page, 'passport')).toEqual([]);
    await page.getByTestId('settings-clear-places').click();
    expect(await readStored<unknown[]>(page, 'savedPlaces.v2')).toEqual([]);
    await expect(page.locator('body')).toContainText('0 disimpan');

    // Privacy copy and official references.
    await expect(page.getByRole('heading', { name: 'Privasi & lokasi' })).toBeVisible();
    await expect(page.locator('body')).toContainText('OpenStreetMap attribution');
    await expect(page.locator('body')).toContainText('JAKIM Halal Malaysia');

    // Reset onboarding requires confirmation and returns to step 1 of the first-visit flow.
    await page.getByTestId('settings-reset-onboarding').click();
    await page.getByTestId('settings-reset-confirm').click();
    await expect(page.getByTestId('onboarding')).toBeVisible();
    expect(await readStored<unknown>(page, 'onboarding.v2')).toBeNull();
    expect(await readStored<unknown>(page, 'location.v2')).toBeNull();
  });
});

// Keep E2E_LOCATION referenced so the shared fixture remains exercised in this spec.
test('shared coarse location fixture is rounded to two decimals', () => {
  expect(E2E_LOCATION.lat.toFixed(2)).toBe('3.14');
  expect(E2E_LOCATION.lon.toFixed(2)).toBe('101.69');
});
