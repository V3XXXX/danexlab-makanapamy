import { test, type Page } from '@playwright/test';
import {
  displayedDish, expect, expectNoHorizontalOverflow, externalRequests, FOOD_BY_ID, FOODS, formatMYR, gotoApp,
  isLightChoice, roll, reroll, stubApis, trackPage, waitForLiveWeather,
} from './helpers';

const TREAT_CATEGORIES = ['snek', 'kuih', 'pencuci_mulut', 'minuman'];

async function openAdvanced(page: Page): Promise<void> {
  const details = page.getByTestId('advanced-filters');
  const isOpen = await details.evaluate((node) => (node as HTMLDetailsElement).open);
  if (!isOpen) await details.locator('summary').click();
  await expect(details).toHaveAttribute('open', '');
}

test.describe('Home — decision engine, modes and filters', () => {
  test('renders the clean location-first hero and rolls a deterministic, rule-based recommendation with only Open-Meteo as a third party', async ({ page }) => {
    // Use the real animation for this test so the roulette and its skip control are observable.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await stubApis(page);
    const tracker = trackPage(page);

    await gotoApp(page);
    const origin = new URL(page.url()).origin;
    const cta = page.getByTestId('hero-roll');
    await expect(cta).toBeVisible();
    await expect(cta).toContainText('Pilih makanan aku');
    await expect(page.getByRole('heading', { level: 1, name: 'Lapar, tapi tak tahu nak makan apa?' })).toBeVisible();
    await expect(page.getByText('Kami pilihkan. Kau pergi makan je.')).toBeVisible();
    await expect(page.getByTestId('mode-dish')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('mode-place')).toHaveAttribute('aria-pressed', 'false');
    // Clean landing: no catalogue/passport stats clutter; discovery chips and budget bands are present.
    await expect(page.getByTestId('hero-stats')).toHaveCount(0);
    await expect(page.getByTestId('cuisine-discovery')).toBeVisible();
    for (const band of ['under5', '5to10', '10to20', '20to40', 'free']) {
      await expect(page.getByTestId(`budget-${band}`)).toBeVisible();
    }
    await expect(page.getByTestId('budget-free')).toHaveAttribute('aria-pressed', 'true');
    // Advanced filters + weather are collapsed by default, but weather still loads.
    await expect(page.getByTestId('advanced-filters')).not.toHaveAttribute('open', '');
    await expect(page.locator('body')).not.toContainText(String(FOODS.length));
    await waitForLiveWeather(page);
    await expect(page.getByTestId('weather-kind')).toHaveText('Hujan');

    // Roulette plays, can be skipped, and leaves a settled result card.
    await cta.click();
    await expect(page.getByTestId('roulette')).toBeVisible();
    await expect(page.getByTestId('roulette').getByRole('img')).toHaveCount(1);
    await expect(page.locator('.reel-tile').first()).toBeVisible();
    await page.getByTestId('roulette-skip').click();
    const card = page.getByTestId('recommendation-card');
    await expect(card).toBeVisible();
    await expect(page.getByTestId('roulette')).toHaveCount(0);

    const food = await displayedDish(page);
    await expect(card).toContainText(food.descMs);
    await expect(card).toContainText(formatMYR(food.priceMin, food.priceMax));
    await expect(card).toContainText('Anggaran');
    await expect(page.locator(`img[src="${food.image}"]`).first()).toBeVisible();

    // Official Google Maps search link for the recommended dish (location-aware when a location exists).
    const gmaps = card.getByTestId('dish-gmaps-search');
    const gmapsHref = decodeURIComponent((await gmaps.getAttribute('href')) ?? '');
    expect(gmapsHref).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(gmapsHref).toContain(food.nameMs);
    expect(gmapsHref).toContain('near 3.14,101.69');
    expect(gmapsHref).not.toMatch(/key=|token/i);
    await expect(gmaps).toHaveAttribute('target', '_blank');
    await expect(gmaps).toHaveAttribute('rel', /noopener/);
    await expect(page.getByTestId('dish-gmaps-nearby')).toHaveCount(1);
    await expect(page.getByTestId('dish-nearby-link')).toHaveAttribute('href', '#/berdekatan');

    // No third-party asset or font requests; the only external call is Open-Meteo weather.
    const external = externalRequests(tracker.requests, origin);
    expect(external.length).toBeGreaterThan(0);
    for (const url of external) expect(url, `unexpected third-party request: ${url}`).toMatch(/^https:\/\/api\.open-meteo\.com\//);
    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.consoleErrors).toEqual([]);
    await expectNoHorizontalOverflow(page);
  });

  test('each mode is a hard rule on the actual displayed dish, resets shown results and toggles off', async ({ page }) => {
    await stubApis(page, { weather: 'rain' });
    await gotoApp(page);
    await waitForLiveWeather(page);
    await openAdvanced(page);
    await roll(page);

    // Mode Pokai: RM6 cap, no alcohol.
    await page.getByTestId('mode-pokai').click();
    await expect(page.getByTestId('mode-pokai')).toHaveAttribute('aria-pressed', 'true');
    // Changing a rule invalidates the shown result instead of displaying a stale dish.
    await expect(page.getByTestId('recommendation-card')).toHaveCount(0);
    await roll(page);
    let food = await displayedDish(page);
    expect(food.priceMin).toBeLessThanOrEqual(6);
    expect(food.dietary).not.toContain('contains-alcohol');

    // Mode Student: RM10 cap, no alcohol.
    await page.getByTestId('mode-student').click();
    await expect(page.getByTestId('mode-student')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    food = await displayedDish(page);
    expect(food.priceMin).toBeLessThanOrEqual(10);
    expect(food.dietary).not.toContain('contains-alcohol');

    // Mode Baru Gaji: a proper treat (priceMax >= RM15), not a snack/drink-only category.
    await page.getByTestId('mode-baru-gaji').click();
    await expect(page.getByTestId('mode-baru-gaji')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    food = await displayedDish(page);
    expect(food.priceMax).toBeGreaterThanOrEqual(15);
    expect(TREAT_CATEGORIES).not.toContain(food.category);

    // Mode Hujan: only rainy-weather dishes.
    await page.getByTestId('mode-hujan').click();
    await expect(page.getByTestId('mode-hujan')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    food = await displayedDish(page);
    expect(food.weather).toContain('hujan');

    // Mode Diet Esok: lighter options, never fried or alcoholic.
    await page.getByTestId('mode-diet-esok').click();
    await expect(page.getByTestId('mode-diet-esok')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    food = await displayedDish(page);
    expect(isLightChoice(food)).toBe(true);
    expect(food.dietary).not.toContain('fried');

    // Mode Cuaca: follows live rainy weather, so only rainy dishes qualify.
    await page.getByTestId('mode-cuaca').click();
    await expect(page.getByTestId('mode-cuaca')).toHaveAttribute('aria-pressed', 'true');
    await roll(page);
    food = await displayedDish(page);
    expect(food.weather).toContain('hujan');

    // Toggling the active mode off clears it; a fresh roll still works.
    await page.getByTestId('mode-cuaca').click();
    await expect(page.getByTestId('mode-cuaca')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('recommendation-card')).toHaveCount(0);
    await roll(page);
    await reroll(page);
    expect(FOOD_BY_ID.has((await displayedDish(page)).id)).toBe(true);
  });

  test('explains an impossible filter combination and relaxes one constraint at a time', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page);
    await waitForLiveWeather(page);
    await openAdvanced(page);

    // Drinks + Perlis + late-night has zero matches in the catalogue.
    await page.getByTestId('filter-category').selectOption('minuman');
    await page.getByTestId('filter-state').selectOption('perlis');
    await page.getByTestId('filter-meal').selectOption('lewat_malam');
    await expect(page.getByTestId('active-filter-count')).toContainText('3');

    await page.getByTestId('hero-roll').click();
    const empty = page.getByTestId('empty-state');
    await expect(empty).toBeVisible();
    await expect(page.getByTestId('recommendation-card')).toHaveCount(0);
    await expect(page.getByTestId('relax-meal')).toBeVisible();
    await expect(page.getByTestId('relax-state')).toBeVisible();
    await expect(page.getByTestId('relax-category')).toBeVisible();
    await expect(page.getByTestId('relax-mode')).toHaveCount(0);
    // The empty state is announced, not just visual.
    await expect(empty).toHaveAttribute('role', 'status');

    // Relaxing the meal window keeps the other constraints and yields a Perlis drink immediately.
    await page.getByTestId('relax-meal').click();
    await expect(page.getByTestId('recommendation-card')).toBeVisible();
    await expect(empty).toHaveCount(0);
    const drink = await displayedDish(page);
    expect(drink.category).toBe('minuman');
    expect(drink.states).toContain('perlis');
    expect(drink.meals.length).toBeGreaterThan(0);

    // Clear filters restores the unfiltered state.
    await page.getByTestId('clear-filters').click();
    await expect(page.getByTestId('filter-category')).toHaveValue('any');
    await expect(page.getByTestId('filter-state')).toHaveValue('any');
    await expect(page.getByTestId('active-filter-count')).toHaveText('0 aktif');
    await expect(page.getByTestId('clear-filters')).toBeDisabled();
  });

  test('falls back to manual weather when Open-Meteo fails, and Mode Cuaca obeys the manual choice', async ({ page }) => {
    await stubApis(page, { weather: 'fail' });
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoApp(page);
    await openAdvanced(page);

    const widget = page.getByTestId('weather-widget');
    await expect(widget.getByText('Cuaca tak dapat disemak sekarang')).toBeVisible();
    await expect(widget.getByRole('alert')).toContainText('pilih cuaca secara manual');
    await expect(widget).not.toContainText('Live Open-Meteo');
    const callsAfterFirstFailure = requests.filter((url) => url.startsWith('https://api.open-meteo.com/')).length;
    expect(callsAfterFirstFailure).toBe(1);

    // Retry hits Open-Meteo again and stays calm when it fails again.
    await widget.getByRole('button', { name: 'Cuba lagi' }).click();
    await expect
      .poll(() => requests.filter((url) => url.startsWith('https://api.open-meteo.com/')).length)
      .toBeGreaterThanOrEqual(callsAfterFirstFailure + 1);
    await expect(widget.getByText('Cuaca tak dapat disemak sekarang')).toBeVisible();

    // Pick manual "Sejuk" weather, then ask Mode Cuaca.
    await widget.getByRole('button', { name: 'Sejuk', exact: true }).click();
    await expect(widget.getByRole('button', { name: 'Sejuk', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(widget.getByTestId('weather-kind')).toHaveText('Sejuk');
    await expect(widget).toContainText('Pilihan manual');

    await page.getByTestId('mode-cuaca').click();
    await roll(page);
    const food = await displayedDish(page);
    expect(food.weather).toContain('sejuk');
  });

  test('shows attributed dish details, generates a share card, downloads PNG and copies text', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await stubApis(page);
    await gotoApp(page);
    await waitForLiveWeather(page);
    await roll(page);
    const food = await displayedDish(page);

    // Detail modal: description, estimate label, sources, image credit/fallback disclosure.
    await page.getByTestId('details-button').click();
    const modal = page.getByTestId('food-detail-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByRole('heading', { name: food.nameMs, level: 2 })).toBeVisible();
    await expect(modal).toContainText(food.descMs);
    await expect(modal).toContainText('Anggaran harga');
    await expect(modal).toContainText('Julat anggaran di kedai biasa');
    const hrefs = await modal.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    for (const source of food.sources) expect(hrefs).toContain(source.url);
    if (food.image === 'food/fallback.svg') {
      await expect(modal).toContainText('ilustrasi asal DanexLab');
    } else {
      await expect(modal).toContainText(food.imageCredit.author);
      await expect(modal).toContainText(food.imageCredit.license);
      expect(hrefs).toContain(food.imageCredit.sourceUrl);
      expect(hrefs).toContain(food.imageCredit.licenseUrl);
    }

    // Share modal opens above the detail modal and Escape only closes the top dialog.
    await modal.getByRole('button', { name: 'Kongsi kad' }).click();
    const share = page.getByTestId('share-modal');
    await expect(share).toBeVisible();
    const preview = share.getByRole('img', { name: `Pratonton kad kongsi untuk ${food.nameMs}` });
    await expect(preview).toBeVisible();
    await expect(share.getByRole('textbox', { name: 'Salin teks' })).toHaveValue(new RegExp(food.nameMs));

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      share.getByRole('button', { name: 'Muat turun PNG' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`makanapamy-${food.id}.png`);
    await expect(share.getByRole('status')).toContainText('Kad berjaya dimuat turun');

    await share.getByRole('button', { name: 'Salin teks', exact: true }).click();
    await expect(share.getByRole('status')).toContainText('Teks disalin');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain(food.nameMs);
    expect(copied).toContain('#/');

    await page.keyboard.press('Escape');
    await expect(share).toHaveCount(0);
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });
});
