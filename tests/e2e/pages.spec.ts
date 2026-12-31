import { test } from '@playwright/test';
import {
  expect, expectNoHorizontalOverflow, FALLBACK_IMAGE, FOODS, FOOD_BY_ID, gotoApp, seedStorage, stubApis, trackPage,
} from './helpers';

const readStored = <T,>(page: import('@playwright/test').Page, key: string) =>
  page.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey) ?? 'null') as unknown, `danex.makanapamy.v1.${key}`) as Promise<T | null>;

const PREFIX = 'danex.makanapamy.v1.';

test.describe('Favourites, passport, about and local persistence', () => {
  test('favourites list, remove, confirm-before-clear, persist across reload and show an empty state', async ({ page }) => {
    await stubApis(page);
    await seedStorage(page, { favourites: ['nasi-lemak', 'teh-tarik'] });
    await gotoApp(page, '#/simpanan');

    await expect(page.getByTestId('fav-count')).toHaveText('2 hidangan disimpan');
    const grid = page.getByTestId('fav-grid');
    await expect(grid.getByRole('article')).toHaveCount(2);
    await expect(page.getByTestId('food-card-nasi-lemak')).toBeVisible();
    await expect(page.getByTestId('food-card-teh-tarik')).toBeVisible();

    // Remove one dish from its card.
    const teh = FOOD_BY_ID.get('teh-tarik')!;
    await page.getByRole('button', { name: `Buang dari simpanan: ${teh.nameMs}` }).click();
    await expect(page.getByTestId('food-card-teh-tarik')).toHaveCount(0);
    await expect(page.getByTestId('fav-count')).toHaveText('1 hidangan disimpan');
    expect(await readStored<string[]>(page, 'favourites')).toEqual(['nasi-lemak']);

    // Reload keeps the saved dish (init-script seed does not overwrite existing storage).
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('fav-count')).toHaveText('1 hidangan disimpan');
    await expect(page.getByTestId('food-card-nasi-lemak')).toBeVisible();

    // Clearing requires explicit confirmation; Cancel keeps everything.
    await page.getByRole('button', { name: 'Kosongkan simpanan' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Buang semua hidangan yang disimpan?');
    await dialog.getByRole('button', { name: 'Batal' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('food-card-nasi-lemak')).toBeVisible();

    await page.getByRole('button', { name: 'Kosongkan simpanan' }).click();
    await page.getByTestId('fav-clear-confirm').click();
    await expect(page.getByTestId('fav-grid')).toHaveCount(0);
    await expect(page.getByTestId('fav-empty')).toContainText('Belum ada simpanan.');
    expect(await readStored<string[]>(page, 'favourites')).toEqual([]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('fav-empty')).toBeVisible();
    await page.getByRole('link', { name: 'Cari makan sekarang' }).click();
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('passport stamps per state, filters tried dishes, persists and clears after confirmation', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/pasport');

    const perlis = FOODS.filter((food) => food.state === 'perlis');
    expect(perlis.length).toBeGreaterThan(0);
    const first = perlis[0]!;
    await expect(page.getByTestId('passport-tried-count')).toContainText(`0/${FOODS.length}`);
    await expect(page.getByTestId('passport-summary')).toContainText('0 / 16 negeri & wilayah dikunjungi');

    await page.getByTestId('passport-state-perlis').click();
    const region = page.getByTestId('passport-region');
    await expect(region.getByRole('heading', { level: 2 })).toHaveText('Perlis');
    await expect(region.getByTestId('passport-grid').getByRole('article')).toHaveCount(perlis.length);

    const firstCard = region.getByTestId(`food-card-${first.id}`);
    await firstCard.getByRole('button', { name: 'Tandakan dah cuba' }).click();
    await expect(page.getByTestId('passport-tried-count')).toContainText(`1/${FOODS.length}`);
    await expect(page.getByTestId('passport-summary')).toContainText('1 / 16 negeri & wilayah dikunjungi');
    expect(await readStored<string[]>(page, 'passport')).toEqual([first.id]);
    expect(await page.getByTestId('passport-state-perlis').textContent()).toContain('Dikunjungi');
    await expect(firstCard.getByRole('button', { name: 'Buang tanda cuba' })).toHaveAttribute('aria-pressed', 'true');

    // Filter chips inside the region.
    const filters = region.getByRole('group');
    await filters.getByRole('button', { name: 'Dah cuba' }).click();
    await expect(region.getByTestId('passport-grid').getByRole('article')).toHaveCount(1);
    await filters.getByRole('button', { name: 'Belum cuba' }).click();
    await expect(region.getByTestId('passport-grid').getByRole('article')).toHaveCount(perlis.length - 1);
    await filters.getByRole('button', { name: 'Semua' }).click();
    await expect(region.getByTestId('passport-grid').getByRole('article')).toHaveCount(perlis.length);

    // Persisted across reload.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('passport-tried-count')).toContainText(`1/${FOODS.length}`);
    await page.getByTestId('passport-state-perlis').click();
    const persisted = page.getByTestId(`food-card-${first.id}`);
    await expect(persisted.getByRole('button', { name: 'Buang tanda cuba' })).toHaveAttribute('aria-pressed', 'true');

    // Reset asks for confirmation; Cancel keeps the stamp.
    await page.getByRole('button', { name: 'Set semula pasport' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText('Padam semua cop pasport anda?');
    await confirm.getByRole('button', { name: 'Batal' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(page.getByTestId('passport-tried-count')).toContainText(`1/${FOODS.length}`);

    // Untick the dish; with nothing tried the reset control is no longer offered.
    await persisted.getByRole('button', { name: 'Buang tanda cuba' }).click();
    await expect(page.getByTestId('passport-tried-count')).toContainText(`0/${FOODS.length}`);
    await expect(page.getByRole('button', { name: 'Set semula pasport' })).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });

  test('passport shows a completed state stamp, nationwide section, and reset confirmation', async ({ page }) => {
    await stubApis(page);
    const labuan = FOODS.filter((food) => food.state === 'labuan');
    expect(labuan.length).toBeGreaterThan(0);
    await seedStorage(page, { passport: labuan.map((food) => food.id) });
    await gotoApp(page, '#/pasport');

    await expect(page.getByTestId('passport-tried-count')).toContainText(`${labuan.length}/${FOODS.length}`);
    const labuanCard = page.getByTestId('passport-state-labuan');
    await expect(labuanCard).toContainText('Dikunjungi');
    await expect(labuanCard.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    await labuanCard.click();
    const region = page.getByTestId('passport-region');
    await expect(region.getByRole('heading', { level: 2 })).toHaveText('W.P. Labuan');
    await expect(region).toContainText('Semua hidangan utama negeri ini dah dicuba. Cop emas!');

    // Nationwide staples are a separate section.
    await page.getByTestId('passport-state-nationwide').click();
    await expect(region.getByRole('heading', { level: 2 })).toHaveText('Kebangsaan');
    const nationwideCount = FOODS.filter((food) => food.state === 'nationwide').length;
    await expect(region.getByTestId('passport-grid').getByRole('article')).toHaveCount(nationwideCount);
    await expect(page.getByTestId('passport-state-nationwide')).toHaveAttribute('aria-pressed', 'true');

    // Putrajaya falls back to associated dishes if it has no primary dish.
    await page.getByTestId('passport-state-putrajaya').click();
    await expect(region.getByRole('heading', { level: 2 })).toHaveText('W.P. Putrajaya');
    const putrajayaPrimary = FOODS.filter((food) => food.state === 'putrajaya').length;
    const putrajayaAssociated = FOODS.filter((food) => food.state !== 'nationwide' && food.states.includes('putrajaya')).length;
    await expect(region.getByTestId('passport-grid').getByRole('article')).toHaveCount(putrajayaPrimary || putrajayaAssociated);

    // Reset: confirm dialog is modal and the confirm button is explicit.
    await page.getByRole('button', { name: 'Set semula pasport' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Batal' }).click();
    await expect(page.getByTestId('passport-tried-count')).toContainText(`${labuan.length}/${FOODS.length}`);
    await page.getByRole('button', { name: 'Set semula pasport' }).click();
    await page.getByTestId('passport-reset-confirm').click();
    await expect(page.getByTestId('passport-tried-count')).toContainText(`0/${FOODS.length}`);
    await expect(page.getByTestId('passport-summary')).toContainText('0 / 16 negeri & wilayah dikunjungi');
    expect(await readStored<string[]>(page, 'passport')).toEqual([]);
  });

  test('about page explains privacy, honesty, AI assistance and credits every photo', async ({ page }) => {
    await stubApis(page);
    const tracker = trackPage(page);
    await gotoApp(page, '#/tentang');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Krisis kecil, diselesaikan dengan serius.');
    for (const heading of [
      'Kenapa MakanApaMY wujud?', 'Bagaimana cadangan dibuat', 'Privasi', 'Tentang harga, diet & sumber',
      'Pendedahan pembangunan dibantu AI',
    ]) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }
    await expect(page.locator('body')).toContainText('Danish Asyraf');
    await expect(page.locator('body')).toContainText('DanexLab');

    const links = await page.locator('main a').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
    for (const file of ['CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md', 'BRANDING.md', 'THIRD_PARTY_NOTICES.md', 'docs/CREDITS.md']) {
      expect(links, `missing repository link to ${file}`).toContain(`https://github.com/V3XXXX/danexlab-makanapamy/blob/main/${file}`);
    }

    // Credits: 12 shown first, then every licensed photo with outbound source + licence links.
    const photos = FOODS.filter((food) => food.image !== FALLBACK_IMAGE);
    const fallbacks = FOODS.filter((food) => food.image === FALLBACK_IMAGE);
    const credits = page.getByTestId('credits-section');
    await expect(credits).toContainText(`${photos.length} foto berlesen daripada Wikimedia Commons, ${fallbacks.length} ilustrasi asal`);
    const list = credits.getByTestId('credits-list');
    await expect(list.locator(':scope > li')).toHaveCount(12);
    await page.getByTestId('credits-show-all').click();
    await expect(list.locator(':scope > li')).toHaveCount(photos.length);
    await expect(credits).toContainText(`Menunjukkan ${photos.length} daripada ${photos.length} kredit`);
    expect(await list.locator('a').count()).toBe(photos.length * 2);
    const creditHrefs = await list.locator('a').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
    for (const href of creditHrefs) expect(href).toMatch(/^https:\/\/(commons\.wikimedia\.org|creativecommons\.org)\//);
    // Fallback illustration dishes are disclosed honestly by name.
    for (const food of fallbacks.slice(0, 4)) await expect(credits).toContainText(food.nameMs);

    // No attribution photo is actually loaded on this page, and no external calls are needed.
    expect(tracker.requests.filter((url) => url.includes('commons.wikimedia.org'))).toEqual([]);
    await expectNoHorizontalOverflow(page);
    await page.getByRole('link', { name: 'Kembali ke Cari Makan' }).click();
    await expect(page.getByTestId('hero-roll')).toBeVisible();
  });

  test('unknown routes show a bilingual 404 with routes back to the app', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/tiada-halaman');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Halaman tidak dijumpai.');
    await page.getByRole('link', { name: 'Balik ke Cari Makan' }).click();
    await expect(page.getByTestId('hero-roll')).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('language and theme toggles update the document, persist across reload and update copy', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await expect(page.getByTestId('hero-roll')).toBeVisible();

    // Default: Bahasa Melayu, light theme (headless prefers light).
    await expect(page.locator('html')).toHaveAttribute('lang', 'ms-MY');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeVisible();

    // Theme toggle persists.
    await page.getByRole('button', { name: 'Tukar tema terang/gelap' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await readStored<string>(page, 'theme')).toBe('dark');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Tukar tema terang/gelap' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await readStored<string>(page, 'theme')).toBe('light');

    // Language switch: every navigation label and the hero copy become English.
    await page.getByRole('button', { name: 'Switch to English EN' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-MY');
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toContainText('Explore');
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toContainText('Nearby');
    await expect(page.getByTestId('hero-roll')).toContainText('Pick my food');
    await expect(page.getByRole('heading', { level: 1, name: 'Hungry, but not sure what to eat?' })).toBeVisible();
    expect(await readStored<string>(page, 'lang')).toBe('en');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-MY');

    // A dish description also switches language in the UI.
    await page.goto(page.url().split('#')[0] + '#/katalog?q=nasi%20lemak', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const nasi = FOOD_BY_ID.get('nasi-lemak')!;
    const card = page.getByTestId('food-card-nasi-lemak');
    await expect(card).toContainText(nasi.nameEn);
    await card.getByRole('button', { name: nasi.nameEn, exact: true }).click();
    const modal = page.getByTestId('food-detail-modal');
    await expect(modal).toContainText(nasi.descEn);
    await expect(modal).toContainText('Estimated price');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Tukar ke Bahasa Melayu BM' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ms-MY');
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), `${PREFIX}lang`)).toBe(JSON.stringify('ms'));
  });
});
