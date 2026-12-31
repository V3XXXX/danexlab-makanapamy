import AxeBuilder from '@axe-core/playwright';
import { test } from '@playwright/test';
import {
  displayedDish, expect, expectNoHorizontalOverflow, gotoApp, roll, stubApis, trackPage, waitForLiveWeather,
} from './helpers';

test.describe('Mobile 390×844 — menu, flows, overflow and accessibility', () => {
  test('mobile menu opens, navigates, closes on Escape and every route fits the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await waitForLiveWeather(page);
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeHidden();
    await expectNoHorizontalOverflow(page);

    // Track the trigger by its stable aria-controls attribute because its label toggles open/close.
    const menuButton = page.locator('button[aria-controls="mobile-menu"]');
    await expect(menuButton).toHaveAccessibleName('Buka menu');
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await menuButton.tap();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(menuButton).toHaveAccessibleName('Tutup menu');
    const mobileNav = page.getByRole('navigation', { name: 'Navigasi mudah alih' });
    await expect(mobileNav).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Escape closes the menu and restores focus to the trigger.
    await page.keyboard.press('Escape');
    await expect(mobileNav).toHaveCount(0);
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
    await expect(menuButton).toHaveAccessibleName('Buka menu');

    // Navigate by touch; the menu closes itself.
    await page.getByRole('button', { name: 'Buka menu' }).tap();
    await mobileNav.getByRole('link', { name: 'Katalog' }).tap();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Satu negara.');
    await expect(page).toHaveURL(/#\/katalog$/);
    await expect(page.getByRole('navigation', { name: 'Navigasi mudah alih' })).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    // Check the remaining routes at mobile width for horizontal overflow.
    const routes: Array<{ hash: string; ready: () => Promise<unknown> }> = [
      { hash: '#/peta', ready: () => expect(page.getByTestId('map-controls')).toBeVisible() },
      { hash: '#/simpanan', ready: () => expect(page.getByTestId('fav-empty')).toBeVisible() },
      { hash: '#/pasport', ready: () => expect(page.getByTestId('passport-summary')).toBeVisible() },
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

    // Save the dish with a tap; the toast confirms it.
    const favButton = page.getByTestId('favourite-button');
    await favButton.tap();
    await expect(favButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(`${food.nameMs} disimpan.`)).toBeVisible();

    // Open the menu and jump to Saved; the dish is there.
    await page.getByRole('button', { name: 'Buka menu' }).tap();
    const mobileNav = page.getByRole('navigation', { name: 'Navigasi mudah alih' });
    const savedLink = mobileNav.getByRole('link', { name: /Simpanan/ });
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

  test('axe finds no serious or critical accessibility violations on mobile home and open menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubApis(page);
    await gotoApp(page, '#/');
    await waitForLiveWeather(page);
    await roll(page);
    await expect(page.getByTestId('recommendation-card')).toBeVisible();

    const homeScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = homeScan.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
    expect(
      serious.map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.length} node(s)`),
      JSON.stringify(serious.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.slice(0, 2).map((node) => node.target) })), null, 2),
    ).toEqual([]);

    await page.getByRole('button', { name: 'Buka menu' }).tap();
    await expect(page.getByRole('navigation', { name: 'Navigasi mudah alih' })).toBeVisible();
    const menuScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const menuSerious = menuScan.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
    expect(
      menuSerious.map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.length} node(s)`),
      JSON.stringify(menuSerious.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.slice(0, 2).map((node) => node.target) })), null, 2),
    ).toEqual([]);
  });
});
