import { test } from '@playwright/test';
import {
  expect, expectNoHorizontalOverflow, FOODS, FOOD_BY_ID, FALLBACK_IMAGE, gotoApp, stubApis, trackPage,
} from './helpers';

async function counts(page: import('@playwright/test').Page): Promise<{ shown: number; total: number }> {
  const text = (await page.getByTestId('catalog-results').textContent()) ?? '';
  const numbers = (text.match(/\d+/g) ?? []).map(Number);
  return { shown: numbers[0] ?? -1, total: numbers[1] ?? -1 };
}

async function waitForTotal(page: import('@playwright/test').Page, total: number): Promise<void> {
  await expect.poll(async () => (await counts(page)).total).toBe(total);
}

function cardCount(page: import('@playwright/test').Page): Promise<number> {
  return page.getByTestId('catalog-grid').getByRole('article').count();
}

const withPhotos = FOODS.filter((food) => food.image !== FALLBACK_IMAGE).length;
const fallbacks = FOODS.filter((food) => food.image === FALLBACK_IMAGE).length;

test.describe('Catalogue', () => {
  test.beforeEach(async ({ page }) => {
    await stubApis(page);
  });

  test('paginates 24 at a time, shows honest photo/illustration counts, and loads more', async ({ page }) => {
    const tracker = trackPage(page);
    await gotoApp(page, '#/katalog');
    const origin = new URL(page.url()).origin;

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('catalog-results')).toContainText(`24 daripada ${FOODS.length} hidangan`);
    await expect.poll(() => cardCount(page)).toBe(24);
    await expect(page.getByText(`${withPhotos} foto`, { exact: true })).toBeVisible();
    await expect(page.getByText(`${fallbacks} ilustrasi`, { exact: true })).toBeVisible();
    // The catalogue needs no network: no weather, Overpass or tiles on this page.
    expect(tracker.requests.filter((url) => !url.startsWith(origin) && !url.startsWith('data:'))).toEqual([]);

    await page.getByTestId('catalog-load-more').click();
    await expect.poll(() => cardCount(page)).toBe(48);
    await expect(page.getByTestId('catalog-results')).toContainText(`48 daripada ${FOODS.length} hidangan`);
    await expectNoHorizontalOverflow(page);
    expect(tracker.pageErrors).toEqual([]);
  });

  test('composes search, category, state, diet and sort filters with truthful counts', async ({ page }) => {
    await gotoApp(page, '#/katalog');
    const search = page.getByRole('searchbox', { name: 'Cari hidangan' });
    await expect(search).toBeVisible();

    // Search spans Malay + English names and descriptions.
    await search.fill('laksa');
    await expect.poll(async () => (await counts(page)).total).toBeGreaterThan(1);
    await expect(page.getByTestId('food-card-laksa-penang')).toBeVisible();
    await expect(page.getByTestId('food-card-nasi-lemak')).toHaveCount(0);
    const laksaTotal = (await counts(page)).total;

    // No results → explanatory empty state with a single reset CTA.
    await search.fill('zzzzzz-tiada');
    await waitForTotal(page, 0);
    const empty = page.getByTestId('catalog-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Tiada hidangan sepadan.');
    await empty.getByRole('button', { name: 'Kosongkan penapis katalog' }).click();
    await waitForTotal(page, FOODS.length);
    await expect(search).toHaveValue('');
    await expect.poll(() => cardCount(page)).toBe(24);

    // Category chip: drinks only.
    await page.getByRole('group', { name: 'Kategori' }).getByRole('button', { name: 'Minuman', exact: true }).click();
    const drinks = FOODS.filter((food) => food.category === 'minuman');
    await waitForTotal(page, drinks.length);
    await expect(page.getByTestId('food-card-teh-tarik')).toBeVisible();
    await expect(page.getByTestId('food-card-lihing')).toBeVisible();
    await expect(page.getByTestId('food-card-nasi-lemak')).toHaveCount(0);

    // State filter composes with category (nationwide drinks list every state).
    await page.getByLabel('Negeri / wilayah').selectOption('perlis');
    const drinksInPerlis = drinks.filter((food) => food.state === 'perlis' || food.states.includes('perlis'));
    await waitForTotal(page, drinksInPerlis.length);
    expect(drinksInPerlis.length).toBeGreaterThan(0);

    // Clear all restores the full catalogue.
    await page.getByRole('button', { name: 'Kosongkan penapis katalog' }).click();
    await waitForTotal(page, FOODS.length);
    await expect(page.getByRole('group', { name: 'Kategori' }).getByRole('button', { name: 'Semua', exact: true })).toHaveAttribute('aria-pressed', 'true');

    // Vegetarian-friendly guidance filter.
    await page.locator('#catalog-diet').selectOption('veg');
    const vegCount = FOODS.filter((food) => food.dietary.includes('vegetarian-friendly') || food.dietary.includes('vegan-friendly')).length;
    await waitForTotal(page, vegCount);
    expect(vegCount).toBeGreaterThan(20);
    await expect(page.getByTestId('food-card-char-kway-teow')).toHaveCount(0);

    // Reset, then sorting by price low → high puts a cheapest dish first and keeps all dishes.
    await page.getByRole('button', { name: 'Kosongkan penapis katalog' }).click();
    await waitForTotal(page, FOODS.length);
    await page.locator('#catalog-sort').selectOption('priceLow');
    const cheapest = Math.min(...FOODS.map((food) => food.priceMin));
    const cheapestIds = FOODS.filter((food) => food.priceMin === cheapest).map((food) => food.id);
    const firstTestId = await page.getByTestId('catalog-grid').getByRole('article').first().getAttribute('data-testid');
    expect(cheapestIds.map((id) => `food-card-${id}`)).toContain(firstTestId);
    await page.locator('#catalog-sort').selectOption('priceHigh');
    const priciest = Math.max(...FOODS.map((food) => food.priceMax));
    const priciestIds = FOODS.filter((food) => food.priceMax === priciest).map((food) => food.id);
    const highFirst = await page.getByTestId('catalog-grid').getByRole('article').first().getAttribute('data-testid');
    expect(priciestIds.map((id) => `food-card-${id}`)).toContain(highFirst);
    expect(laksaTotal).toBeLessThan(FOODS.length);
  });

  test('supports shareable URL filters and opens attributed dish details with favourite toggle', async ({ page }) => {
    await gotoApp(page, '#/katalog?category=minuman&q=teh');
    await expect(page.getByRole('searchbox', { name: 'Cari hidangan' })).toHaveValue('teh');
    await expect(page.getByRole('group', { name: 'Kategori' }).getByRole('button', { name: 'Minuman', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('food-card-teh-tarik')).toBeVisible();
    await expect(page.getByTestId('food-card-lihing')).toHaveCount(0);
    const total = (await counts(page)).total;
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(FOODS.filter((food) => food.category === 'minuman').length);

    // Open Nasi Lemak's detail from a freshly loaded, shareable filtered URL.
    await page.goto('about:blank');
    await gotoApp(page, '#/katalog?q=nasi%20lemak');
    const card = page.getByTestId('food-card-nasi-lemak');
    await expect(card).toBeVisible();
    const food = FOOD_BY_ID.get('nasi-lemak')!;
    await card.getByRole('button', { name: food.nameMs, exact: true }).click();
    const modal = page.getByTestId('food-detail-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByRole('heading', { name: food.nameMs, level: 2 })).toBeVisible();
    await expect(modal).toContainText(food.descMs);
    await expect(modal).toContainText('Anggaran harga');
    const links = await modal.locator('a').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href')));
    for (const source of food.sources) expect(links).toContain(source.url);
    if (food.image === FALLBACK_IMAGE) {
      await expect(modal).toContainText('ilustrasi asal DanexLab');
    } else {
      await expect(modal).toContainText(food.imageCredit.author);
      expect(links).toContain(food.imageCredit.sourceUrl);
      expect(links).toContain(food.imageCredit.licenseUrl);
    }

    // Favourite from inside the modal persists to LocalStorage and updates the nav badge.
    await modal.getByRole('button', { name: 'Simpan hidangan' }).click();
    await expect(modal.getByRole('button', { name: 'Disimpan', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('danex.makanapamy.v1.favourites') ?? '[]') as string[]);
    expect(stored).toEqual(['nasi-lemak']);
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: /Simpanan/ })).toContainText('1');

    // Reload keeps the saved dish.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: /Simpanan/ })).toContainText('1');
  });
});
