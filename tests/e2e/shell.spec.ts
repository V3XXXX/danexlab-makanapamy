import { test, type Page } from '@playwright/test';
import { expect, expectNoHorizontalOverflow, gotoApp, stubApis, trackPage } from './helpers';

async function openMore(page: Page) {
  const menuButton = page.getByRole('button', { name: 'Buka menu' });
  await menuButton.click();
  const secondary = page.getByRole('navigation', { name: 'Navigasi sekunder' });
  await expect(secondary).toBeVisible();
  return secondary;
}

test.describe('App shell, navigation and global UI', () => {
  test('desktop navigation moves between four primary destinations and secondary routes with aria-current and no third-party calls', async ({ page }) => {
    await stubApis(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    const origin = new URL(page.url()).origin;

    const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
    await expect(nav.getByRole('link')).toHaveCount(4);
    await expect(nav.getByRole('link', { name: 'Utama' })).toHaveAttribute('aria-current', 'page');
    // Location-first header chip reflects the seeded location and links to Settings.
    await expect(page.getByTestId('location-chip')).toContainText('Kuala Lumpur');
    await expect(page.getByTestId('location-chip')).toHaveAttribute('href', '#/tetapan');

    await nav.getByRole('link', { name: 'Jelajah' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Satu negara. Banyak alasan untuk makan.' })).toBeVisible();
    await expect(page).toHaveURL(/#\/katalog$/);
    await expect(nav.getByRole('link', { name: 'Jelajah' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('link', { name: 'Berdekatan' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nak makan dekat mana?' })).toBeVisible();
    await expect(page).toHaveURL(/#\/berdekatan$/);
    await expect(nav.getByRole('link', { name: 'Berdekatan' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('link', { name: 'Simpanan' }).click();
    await expect(page.getByTestId('fav-empty')).toBeVisible();
    await expect(page).toHaveURL(/#\/simpanan$/);
    await expect(nav.getByRole('link', { name: 'Simpanan' })).toHaveAttribute('aria-current', 'page');

    // Secondary destinations live under "More": Map, Passport, About and Settings.
    let secondary = await openMore(page);
    for (const label of ['Peta', 'Pasport', 'Tentang', 'Tetapan']) {
      await expect(secondary.getByRole('link', { name: label })).toBeVisible();
    }
    await secondary.getByRole('link', { name: 'Peta' }).click();
    await expect(page.getByTestId('map-controls')).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(page).toHaveURL(/#\/peta$/);
    await expect(page.getByRole('navigation', { name: 'Navigasi sekunder' })).toHaveCount(0);

    secondary = await openMore(page);
    await secondary.getByRole('link', { name: 'Pasport' }).click();
    await expect(page.getByTestId('passport-summary')).toBeVisible();
    await expect(page).toHaveURL(/#\/pasport$/);

    secondary = await openMore(page);
    await secondary.getByRole('link', { name: 'Tentang' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Krisis kecil');
    await expect(page).toHaveURL(/#\/tentang$/);

    secondary = await openMore(page);
    await secondary.getByRole('link', { name: 'Tetapan' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Tetapan' })).toBeVisible();
    await expect(page).toHaveURL(/#\/tetapan$/);

    await nav.getByRole('link', { name: 'Utama' }).click();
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
