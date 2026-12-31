import { test } from '@playwright/test';
import { expect, expectNoHorizontalOverflow, gotoApp, stubApis, trackPage } from './helpers';

test.describe('App shell, navigation and global UI', () => {
  test('desktop navigation moves between all routes with aria-current and no third-party calls', async ({ page }) => {
    await stubApis(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    const origin = new URL(page.url()).origin;

    const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
    await expect(nav.getByRole('link', { name: 'Cari Makan' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('link', { name: 'Katalog' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Satu negara. Banyak alasan untuk makan.' })).toBeVisible();
    await expect(page).toHaveURL(/#\/katalog$/);
    await expect(nav.getByRole('link', { name: 'Katalog' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('link', { name: 'Peta' }).click();
    await expect(page.getByTestId('map-controls')).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(page).toHaveURL(/#\/peta$/);
    await expect(nav.getByRole('link', { name: 'Peta' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('link', { name: 'Simpanan' }).click();
    await expect(page.getByTestId('fav-empty')).toBeVisible();
    await expect(page).toHaveURL(/#\/simpanan$/);

    await nav.getByRole('link', { name: 'Pasport' }).click();
    await expect(page.getByTestId('passport-summary')).toBeVisible();
    await expect(page).toHaveURL(/#\/pasport$/);

    await nav.getByRole('link', { name: 'Tentang' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Krisis kecil');
    await expect(page).toHaveURL(/#\/tentang$/);

    await nav.getByRole('link', { name: 'Cari Makan' }).click();
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);

    // Only local assets + Open-Meteo (home weather) + OSM tiles (map) were requested.
    for (const url of tracker.requests) {
      const allowed = url.startsWith(origin) || url.startsWith('data:') || url.startsWith('blob:')
        || url.startsWith('https://api.open-meteo.com/') || url.startsWith('https://tile.openstreetmap.org/');
      expect(allowed, `unexpected request: ${url}`).toBe(true);
    }
    expect(tracker.pageErrors).toEqual([]);
    await expectNoHorizontalOverflow(page);
  });

  test('skip link moves focus to main content without breaking hash routing', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Lompat ke kandungan utama' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Halaman tidak dijumpai.' })).toHaveCount(0);
  });

  test('offline and online browser events show and hide the offline notice', async ({ page, context }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page.getByText('Anda sedang luar talian. Apl masih boleh digunakan dengan data setempat.')).toHaveCount(0);

    await context.setOffline(true);
    await expect(page.getByText('Anda sedang luar talian. Apl masih boleh digunakan dengan data setempat.')).toBeVisible();
    await context.setOffline(false);
    // The notice disappears once online again.
    await expect(page.getByText(/Anda sedang luar talian/)).toHaveCount(0);
  });
});
