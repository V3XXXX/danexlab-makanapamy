import AxeBuilder from '@axe-core/playwright';
import { test } from '@playwright/test';
import {
  displayedDish, expect, expectNoHorizontalOverflow, gotoApp, nearbyOverpassBody, roll, seedStorage, stubApis, trackPage,
  waitForLiveWeather,
} from './helpers';

test.describe('Mobile 390×844 — menu, flows, overflow and accessibility', () => {
  test('mobile has four primary bottom-nav destinations, a secondary menu, and every route fits the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await waitForLiveWeather(page);
    // Desktop primary navigation is hidden on mobile; bottom navigation takes over.
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeHidden();
    const bottomNav = page.getByRole('navigation', { name: 'Navigasi bawah mudah alih' });
    await expect(bottomNav).toBeVisible();
    await expect(bottomNav.getByRole('link')).toHaveCount(4);
    await expect(bottomNav.getByRole('link', { name: 'Utama' })).toHaveAttribute('aria-current', 'page');
    await expectNoHorizontalOverflow(page);

    // More menu: trigger by stable aria-controls because its label toggles open/close.
    const menuButton = page.locator('button[aria-controls="mobile-menu"]');
    await expect(menuButton).toHaveAccessibleName('Buka menu');
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await menuButton.tap();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(menuButton).toHaveAccessibleName('Tutup menu');
    const mobileMenu = page.getByRole('navigation', { name: 'Navigasi sekunder' });
    await expect(mobileMenu).toBeVisible();
    for (const label of ['Peta', 'Pasport', 'Tentang', 'Tetapan']) {
      await expect(mobileMenu.getByRole('link', { name: label })).toBeVisible();
    }
    await expectNoHorizontalOverflow(page);

    // Escape closes the menu and restores focus to the trigger.
    await page.keyboard.press('Escape');
    await expect(mobileMenu).toHaveCount(0);
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
    await expect(menuButton).toHaveAccessibleName('Buka menu');

    // Navigate by touch from the secondary menu; the menu closes itself.
    await page.getByRole('button', { name: 'Buka menu' }).tap();
    await mobileMenu.getByRole('link', { name: 'Tetapan' }).tap();
    await expect(page.getByRole('heading', { level: 1, name: 'Tetapan' })).toBeVisible();
    await expect(page).toHaveURL(/#\/tetapan$/);
    await expect(page.getByRole('navigation', { name: 'Navigasi sekunder' })).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    // Primary bottom nav navigates by touch.
    await bottomNav.getByRole('link', { name: 'Jelajah' }).tap();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Satu negara.');
    await expect(page).toHaveURL(/#\/katalog$/);
    await expect(bottomNav.getByRole('link', { name: 'Jelajah' })).toHaveAttribute('aria-current', 'page');
    await expectNoHorizontalOverflow(page);

    // Check the remaining routes at mobile width for horizontal overflow.
    const routes: Array<{ hash: string; ready: () => Promise<unknown> }> = [
      { hash: '#/berdekatan', ready: () => expect(page.getByRole('heading', { level: 1, name: 'Nak makan dekat mana?' })).toBeVisible() },
      { hash: '#/peta', ready: () => expect(page.getByTestId('map-controls')).toBeVisible() },
      { hash: '#/simpanan', ready: () => expect(page.getByTestId('fav-empty')).toBeVisible() },
      { hash: '#/pasport', ready: () => expect(page.getByTestId('passport-summary')).toBeVisible() },
      { hash: '#/tetapan', ready: () => expect(page.getByRole('heading', { level: 1, name: 'Tetapan' })).toBeVisible() },
      { hash: '#/tentang', ready: () => expect(page.getByRole('heading', { level: 1 })).toContainText('Krisis kecil') },
      { hash: '#/', ready: () => expect(page.getByTestId('hero-roll')).toBeVisible() },
    ];
    for (const route of routes) {
      await page.goto(route.hash, { waitUntil: 'domcontentloaded' });
      await route.ready();
      await expectNoHorizontalOverflow(page);
    }

    // Map route loaded Leaflet; only local assets, Open-Meteo and OSM tiles were requested.
    const origin = new URL(page.url()).origin;
    for (const url of tracker.requests) {
      const allowed = url.startsWith(origin) || url.startsWith('data:') || url.startsWith('blob:')
        || url.startsWith('https://api.open-meteo.com/') || url.startsWith('https://tile.openstreetmap.org/');
      expect(allowed, `unexpected request: ${url}`).toBe(true);
    }
    expect(tracker.pageErrors).toEqual([]);
  });

  test('mobile roll, save to favourites and navigate by touch with no overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    await gotoApp(page, '#/');
    await waitForLiveWeather(page);
    await roll(page);
    const food = await displayedDish(page);
    await expectNoHorizontalOverflow(page);

    // Official Google Maps link is generated locally and has no API key.
    const gmaps = page.getByTestId('dish-gmaps-search');
    const href = decodeURIComponent((await gmaps.getAttribute('href')) ?? '');
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(href).toContain('near 3.14,101.69');
    expect(href).not.toMatch(/key=|token/i);
    await expect(gmaps).toHaveAttribute('target', '_blank');

    // Save the dish with a tap; the toast confirms it.
    const favButton = page.getByTestId('favourite-button');
    await favButton.tap();
    await expect(favButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(`${food.nameMs} disimpan.`)).toBeVisible();

    // The mobile bottom nav shows the saved badge and navigates to Saved; the dish is there.
    const bottomNav = page.getByRole('navigation', { name: 'Navigasi bawah mudah alih' });
    const savedLink = bottomNav.getByRole('link', { name: /Simpanan/ });
    await expect(savedLink).toContainText('1');
    await savedLink.tap();
    await expect(page.getByTestId('fav-count')).toHaveText('1 hidangan disimpan');
    await expect(page.getByTestId(`food-card-${food.id}`)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Tap the dish title to open its detail dialog at mobile width.
    await page.getByTestId(`food-card-${food.id}`).getByRole('button').first().tap();
    const modal = page.getByTestId('food-detail-modal');
    await expect(modal).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });

  test('mobile place mode and Nearby page expose official Google Maps links and fit the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page, { overpassBody: nearbyOverpassBody() });
    await gotoApp(page, '#/');
    await waitForLiveWeather(page);

    // Place mode on the home decision card.
    await page.getByTestId('mode-place').tap();
    await expect(page.getByTestId('mode-place')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('radius-3000')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('hero-roll').tap();
    const card = page.getByTestId('place-card');
    await expect(card).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Official directions & search links on the recommended establishment.
    const directions = (await card.getByTestId('place-directions').getAttribute('href')) ?? '';
    expect(directions).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=3\.\d+%2C101\.\d+/);
    expect(directions).not.toContain('origin=');
    const search = decodeURIComponent((await card.getByTestId('place-gmaps-search').getAttribute('href')) ?? '');
    expect(search).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(search).toContain('near 3.1');
    await expect(card.getByTestId('place-directions')).toHaveAttribute('target', '_blank');
    await expect(card.getByTestId('place-osm-link')).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\//);
    await expect(card.getByTestId('place-budget-note')).toContainText('Harga menu tiada');

    // Save the place from the recommended card.
    await card.getByTestId('place-save').tap();
    await expect(card.getByTestId('place-save')).toHaveAttribute('aria-pressed', 'true');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('danex.makanapamy.v1.savedPlaces.v2') ?? '[]') as unknown[]);
    expect(saved).toHaveLength(1);

    // Nearby page by touch via the bottom nav.
    await page.getByRole('navigation', { name: 'Navigasi bawah mudah alih' }).getByRole('link', { name: 'Berdekatan' }).tap();
    await expect(page.getByRole('heading', { level: 1, name: 'Nak makan dekat mana?' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('nearby-search').tap();
    const list = page.getByTestId('nearby-list');
    await expect(list).toBeVisible();
    await expect(list.getByTestId('place-card')).toHaveCount(4);
    await expect(page.getByTestId('nearby-count')).toContainText('4 tempat dalam 3 km');
    await expectNoHorizontalOverflow(page);

    // Refresh forces a live Overpass request; the label is honest about live vs cache.
    await page.getByTestId('nearby-refresh').tap();
    await expect(page.getByTestId('nearby-source')).toContainText('Live Overpass');
    await expect(list.getByTestId('place-card')).toHaveCount(4);
    await expectNoHorizontalOverflow(page);
  });

  test('fresh mobile visit shows onboarding without requesting geolocation and completes by manual selection', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    // Track any geolocation call and make sure it never happens before an explicit tap.
    await page.addInitScript(() => {
      (window as unknown as { __geo_calls: number }).__geo_calls = 0;
      const stub = {
        getCurrentPosition() {
          (window as unknown as { __geo_calls: number }).__geo_calls += 1;
        },
      };
      Object.defineProperty(navigator, 'geolocation', { configurable: true, get: () => stub });
    });
    await gotoApp(page, '#/', { onboarding: false });

    const onboarding = page.getByTestId('onboarding');
    await expect(onboarding).toBeVisible();
    await expect(onboarding).toHaveAttribute('data-step', '1');
    await expect(page.getByRole('heading', { level: 1, name: 'Kau dekat mana sekarang?' })).toBeVisible();
    await expect(page.getByTestId('hero-roll')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(0);
    await expectNoHorizontalOverflow(page);

    // Manual location uses only the local list.
    await page.getByTestId('onboarding-manual').selectOption('kuala-lumpur');
    await expect(page.getByTestId('onboarding-current')).toContainText('Kuala Lumpur');
    await page.getByTestId('onboarding-location-continue').tap();
    await expect(onboarding).toHaveAttribute('data-step', '2');
    await expect(page.getByRole('heading', { level: 1, name: 'Pilihan makanan kau?' })).toBeVisible();
    // No preference is preselected; finish is disabled until the user chooses.
    await expect(page.getByTestId('onboarding-finish')).toBeDisabled();
    await expect(page.getByTestId('onboarding-diet-halal')).not.toBeChecked();
    await expect(page.getByTestId('onboarding-diet-non_halal')).not.toBeChecked();
    await expect(page.getByTestId('onboarding-diet-all')).not.toBeChecked();
    await page.getByTestId('onboarding-diet-halal').tap();
    await expect(page.getByTestId('onboarding-allow-reported')).toBeVisible();
    await expect(page.getByTestId('onboarding-allow-reported')).not.toBeChecked();
    await page.getByTestId('onboarding-finish').tap();

    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByTestId('location-chip-mobile')).toContainText('Kuala Lumpur');
    await expect(page.getByTestId('home-diet-halal')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => (window as unknown as { __geo_calls: number }).__geo_calls)).toBe(0);
    const stored = await page.evaluate(() => ({
      onboarding: JSON.parse(localStorage.getItem('danex.makanapamy.v1.onboarding.v2') ?? 'null') as { completed?: boolean } | null,
      diet: JSON.parse(localStorage.getItem('danex.makanapamy.v1.dietaryPreference.v2') ?? 'null') as string | null,
      location: JSON.parse(localStorage.getItem('danex.makanapamy.v1.location.v2') ?? 'null') as { lat?: number; lon?: number } | null,
    }));
    expect(stored.onboarding?.completed).toBe(true);
    expect(stored.diet).toBe('halal');
    expect(stored.location).toMatchObject({ lat: 3.14, lon: 101.69 });
    await expectNoHorizontalOverflow(page);
  });

  test('axe finds no serious or critical accessibility violations on mobile home, nearby, settings and open menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    await gotoApp(page, '#/');
    await waitForLiveWeather(page);
    await roll(page);
    await expect(page.getByTestId('recommendation-card')).toBeVisible();

    const scan = async (label: string) => {
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = result.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
      expect(
        serious.map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.length} node(s)`),
        `${label}: ${JSON.stringify(serious.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.slice(0, 2).map((node) => node.target) })), null, 2)}`,
      ).toEqual([]);
    };

    await scan('mobile home with result');

    await page.getByRole('button', { name: 'Buka menu' }).tap();
    await expect(page.getByRole('navigation', { name: 'Navigasi sekunder' })).toBeVisible();
    await scan('mobile open menu');
    await page.keyboard.press('Escape');

    await page.goto('#/berdekatan', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Nak makan dekat mana?' })).toBeVisible();
    await scan('mobile nearby');

    await page.goto('#/tetapan', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Tetapan' })).toBeVisible();
    await scan('mobile settings');
  });
});

test.describe('Mobile 390×844 — fresh onboarding storage reset helper', () => {
  test('seeded onboarding bypasses the gate', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    await seedStorage(page, { 'onboarding.v2': { completed: true, version: 2, completedAt: 1 } });
    await gotoApp(page, '#/');
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await expect(page.getByTestId('hero-roll')).toBeVisible();
  });
});
