import AxeBuilder from '@axe-core/playwright';
import { test, type Page } from '@playwright/test';
import { expect, gotoApp, roll, stubApis, waitForLiveWeather } from './helpers';

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.slice(0, 4).map((node) => ({ target: node.target, summary: node.failureSummary })),
    }));
}

test.describe('Accessibility — axe scans and keyboard operation', () => {
  test('key pages have no serious or critical axe violations (home, catalogue, nearby, favourites, passport, settings, about, 404)', async ({ page }) => {
    await stubApis(page);
    const checks: Array<{ name: string; hash: string; ready: () => Promise<void> }> = [
      {
        name: 'home with a result',
        hash: '#/',
        ready: async () => {
          await waitForLiveWeather(page);
          await roll(page);
          await expect(page.getByTestId('recommendation-card')).toBeVisible();
        },
      },
      {
        name: 'catalogue',
        hash: '#/katalog',
        ready: async () => {
          await expect(page.getByTestId('catalog-grid')).toBeVisible();
        },
      },
      {
        name: 'nearby with results',
        hash: '#/berdekatan',
        ready: async () => {
          await page.getByTestId('nearby-search').click();
          await expect(page.getByTestId('nearby-list')).toBeVisible();
        },
      },
      {
        name: 'favourites empty',
        hash: '#/simpanan',
        ready: async () => {
          await expect(page.getByTestId('fav-empty')).toBeVisible();
        },
      },
      {
        name: 'passport',
        hash: '#/pasport',
        ready: async () => {
          await expect(page.getByTestId('passport-summary')).toBeVisible();
        },
      },
      {
        name: 'settings',
        hash: '#/tetapan',
        ready: async () => {
          await expect(page.getByRole('heading', { level: 1, name: 'Tetapan' })).toBeVisible();
        },
      },
      {
        name: 'about',
        hash: '#/tentang',
        ready: async () => {
          await expect(page.getByRole('heading', { level: 1 })).toContainText('Krisis kecil');
        },
      },
      {
        name: 'not found',
        hash: '#/tiada',
        ready: async () => {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('Halaman tidak dijumpai.');
        },
      },
    ];

    for (const check of checks) {
      await gotoApp(page, check.hash);
      await check.ready();
      const violations = await seriousViolations(page);
      expect(violations, `axe serious/critical violations on ${check.name}: ${JSON.stringify(violations, null, 2)}`).toEqual([]);
    }
  });

  test('map, open dialogs and English copy also have no serious or critical axe violations', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/peta');
    await expect(page.getByTestId('map-canvas')).toHaveClass(/leaflet-container/);
    await page.getByTestId('search-area').click();
    await expect(page.getByTestId('map-results')).toBeVisible();
    let violations = await seriousViolations(page);
    expect(violations, `axe serious/critical violations on map: ${JSON.stringify(violations, null, 2)}`).toEqual([]);

    // Dish detail dialog is a labelled, modal dialog; check the open state too.
    await page.goto('#/', { waitUntil: 'domcontentloaded' });
    await waitForLiveWeather(page);
    await roll(page);
    await page.getByTestId('details-button').click();
    await expect(page.getByTestId('food-detail-modal')).toBeVisible();
    violations = await seriousViolations(page);
    expect(violations, `axe serious/critical violations on detail dialog: ${JSON.stringify(violations, null, 2)}`).toEqual([]);
    await page.keyboard.press('Escape');

    // Switch to English and scan the home page again.
    await page.getByRole('button', { name: 'Switch to English EN' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-MY');
    violations = await seriousViolations(page);
    expect(violations, `axe serious/critical violations on English home: ${JSON.stringify(violations, null, 2)}`).toEqual([]);
  });

  test('keyboard alone can roll, open a detail dialog, keep focus trapped, and restore focus on Escape', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/');
    await waitForLiveWeather(page);

    // Roll using the keyboard.
    const hero = page.getByTestId('hero-roll');
    await hero.focus();
    await page.keyboard.press('Enter');
    const card = page.getByTestId('recommendation-card');
    await expect(card).toBeVisible();

    // Open the detail dialog from the keyboard; focus moves into the dialog.
    const details = page.getByTestId('details-button');
    await details.focus();
    await page.keyboard.press('Enter');
    const modal = page.getByTestId('food-detail-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveAttribute('role', 'dialog');
    await expect(modal).toHaveAttribute('aria-modal', 'true');
    await expect(modal.getByRole('button', { name: 'Tutup butiran' })).toBeFocused();

    // Tab repeatedly: focus must stay inside the dialog.
    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => {
        const dialog = document.querySelector('[data-testid="food-detail-modal"]');
        return Boolean(dialog && document.activeElement && dialog.contains(document.activeElement));
      });
      expect(inside, `focus escaped the dialog after ${i + 1} Tab press(es)`).toBe(true);
    }

    // Shift+Tab also stays inside and cycles.
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Shift+Tab');
      const inside = await page.evaluate(() => {
        const dialog = document.querySelector('[data-testid="food-detail-modal"]');
        return Boolean(dialog && document.activeElement && dialog.contains(document.activeElement));
      });
      expect(inside).toBe(true);
    }

    // Escape closes the dialog and focus returns to the trigger.
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(details).toBeFocused();
  });


  test('first-visit onboarding steps and Halal opt-in have no serious or critical axe violations', async ({ page }) => {
    await stubApis(page);
    await gotoApp(page, '#/', { onboarding: false });
    await expect(page.getByTestId('onboarding')).toBeVisible();
    // Step 1: location choice without any geolocation prompt.
    let violations = await seriousViolations(page);
    expect(violations, `axe on onboarding step 1: ${JSON.stringify(violations, null, 2)}`).toEqual([]);

    await page.getByTestId('onboarding-manual').selectOption('kuala-lumpur');
    await page.getByTestId('onboarding-location-continue').click();
    await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', '2');
    // Step 2 before choosing (finish disabled).
    violations = await seriousViolations(page);
    expect(violations, `axe on onboarding step 2: ${JSON.stringify(violations, null, 2)}`).toEqual([]);

    await page.getByTestId('onboarding-diet-halal').check();
    await expect(page.getByTestId('onboarding-allow-reported')).toBeVisible();
    violations = await seriousViolations(page);
    expect(violations, `axe on onboarding step 2 with Halal opt-in: ${JSON.stringify(violations, null, 2)}`).toEqual([]);
  });
});
