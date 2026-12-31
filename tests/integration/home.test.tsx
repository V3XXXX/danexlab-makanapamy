import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Food } from '@/types';
import { FOODS } from '@/data/foods';
import { isLightChoice } from '@/lib/recommend';
import { STORAGE_KEYS } from '@/lib/storage';
import { HomePage } from '@/pages/HomePage';
import { mockResponse, openMeteoPayload, readStored, renderPage } from '../helpers';

function weatherFetch(payload = openMeteoPayload()) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith('https://api.open-meteo.com/')) return mockResponse(payload);
    throw new Error(`Unexpected network call in HomePage test: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function findFoodByName(name: string | null): Food {
  const match = FOODS.find((item) => item.nameMs === name || item.nameEn === name);
  if (!match) throw new Error(`No catalogue dish named "${name}"`);
  return match;
}

async function rollAndWait(user: ReturnType<typeof userEvent.setup>): Promise<Food> {
  const name = screen.queryByTestId('dish-name')?.textContent ?? null;
  await user.click(screen.getByTestId('hero-roll'));
  const skip = screen.queryByTestId('roulette-skip');
  if (skip) await user.click(skip);
  const card = await screen.findByTestId('recommendation-card');
  expect(card).toBeInTheDocument();
  const nextName = screen.getByTestId('dish-name').textContent;
  if (name && nextName === name) {
    // A reroll should move away from the current dish when alternatives exist.
    expect(nextName).not.toBe(name);
  }
  return findFoodByName(nextName);
}

async function waitForWeather(): Promise<HTMLElement> {
  const widget = screen.getByTestId('weather-widget');
  await within(widget).findByText('Live Open-Meteo');
  return widget;
}

describe('HomePage decision engine', () => {
  it('renders the hero, loads live weather, and settles the roulette on an eligible dish', async () => {
    const fetchMock = weatherFetch();
    renderPage(<HomePage />, { route: '/', path: '/' });

    expect(screen.getByTestId('hero-roll')).toBeInTheDocument();
    expect(screen.getByTestId('hero-stats')).toHaveTextContent('166');
    expect(screen.getByTestId('hero-stats')).toHaveTextContent('16');
    const widget = await waitForWeather();
    expect(within(widget).getByTestId('weather-kind')).toHaveTextContent('Hujan');
    expect(widget).toHaveTextContent('Terasa 28°C');
    expect(widget).toHaveTextContent('Kelembapan 88%');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('latitude=3.14');

    // fireEvent keeps this synchronous so we can observe the roulette before its reduced-motion timer settles it.
    fireEvent.click(screen.getByTestId('hero-roll'));
    const roulette = screen.getByTestId('roulette');
    expect(roulette).toBeInTheDocument();
    expect(within(roulette).getAllByRole('img').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByTestId('recommendation-card')).not.toBeInTheDocument();
    const card = await screen.findByTestId('recommendation-card', {}, { timeout: 2500 });
    expect(card).toBeInTheDocument();
    expect(screen.queryByTestId('roulette')).not.toBeInTheDocument();
    const food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.id).toBeTruthy();
    expect(within(card).getByText(food.descMs)).toBeInTheDocument();
    expect(within(card).getByText(`${food.priceMax === food.priceMin ? `RM${Math.round(food.priceMin)}` : `RM${Math.round(food.priceMin)}–${Math.round(food.priceMax)}`}`)).toBeInTheDocument();
    // The roulette reels call no AI or extra network APIs.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('skips the roulette, rerolls to another dish, and persists favourites, passport stamps and details', async () => {
    weatherFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('hero-roll'));
    const firstSkip = screen.queryByTestId('roulette-skip');
    if (firstSkip) await user.click(firstSkip);
    const food = findFoodByName(await screen.findByTestId('dish-name').then((node) => node.textContent));

    // Favourite toggles and persists; toast names the dish.
    const favourite = screen.getByTestId('favourite-button');
    expect(favourite).toHaveAttribute('aria-pressed', 'false');
    await user.click(favourite);
    expect(screen.getByTestId('favourite-button')).toHaveAttribute('aria-pressed', 'true');
    expect(readStored<string[]>(STORAGE_KEYS.favourites)).toEqual([food.id]);
    expect(await screen.findByText(`${food.nameMs} disimpan.`)).toBeInTheDocument();

    // Passport stamp toggles and persists.
    const passport = screen.getByTestId('passport-button');
    expect(passport).toHaveAttribute('aria-pressed', 'false');
    await user.click(passport);
    expect(screen.getByTestId('passport-button')).toHaveAttribute('aria-pressed', 'true');
    expect(readStored<string[]>(STORAGE_KEYS.passport)).toEqual([food.id]);

    // Details modal shows description, estimate label, sources, and attribution.
    await user.click(screen.getByTestId('details-button'));
    const modal = await screen.findByTestId('food-detail-modal');
    expect(within(modal).getByRole('heading', { name: food.nameMs })).toBeInTheDocument();
    expect(within(modal).getByText(food.descMs)).toBeInTheDocument();
    expect(within(modal).getByText('Anggaran harga')).toBeInTheDocument();
    const links = within(modal).getAllByRole('link').map((link) => link.getAttribute('href'));
    for (const source of food.sources) expect(links).toContain(source.url);
    if (food.image === 'food/fallback.svg') {
      expect(within(modal).getByText(/ilustrasi asal DanexLab/i)).toBeInTheDocument();
    } else {
      expect(links).toContain(food.imageCredit.sourceUrl);
      expect(links).toContain(food.imageCredit.licenseUrl);
      expect(within(modal).getByText(food.imageCredit.author)).toBeInTheDocument();
    }

    // Escape closes the modal and focus returns to the trigger area.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('food-detail-modal')).not.toBeInTheDocument());

    // Reroll from the recommendation card returns a different eligible dish.
    const reroll = screen.getByTestId('reroll-button');
    await user.click(reroll);
    const skip = screen.queryByTestId('roulette-skip');
    if (skip) await user.click(skip);
    await waitFor(() => expect(screen.getByTestId('dish-name').textContent).not.toBe(food.nameMs));
    expect(screen.getByTestId('dish-name').textContent).not.toBe(food.nameMs);
  });

  it('shows an empty state for impossible filters and relaxes one constraint at a time', async () => {
    weatherFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    // Drinks + Perlis + late night has no matches in the catalogue.
    await user.selectOptions(screen.getByTestId('filter-category'), 'minuman');
    await user.selectOptions(screen.getByTestId('filter-state'), 'perlis');
    await user.selectOptions(screen.getByTestId('filter-meal'), 'lewat_malam');
    expect(screen.getByTestId('active-filter-count')).toHaveTextContent('3 aktif');

    await user.click(screen.getByTestId('hero-roll'));
    const empty = await screen.findByTestId('empty-state');
    expect(empty).toBeInTheDocument();
    expect(screen.queryByTestId('recommendation-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('relax-meal')).toBeInTheDocument();
    expect(screen.getByTestId('relax-state')).toBeInTheDocument();
    expect(screen.getByTestId('relax-category')).toBeInTheDocument();
    expect(screen.queryByTestId('relax-mode')).not.toBeInTheDocument();

    // Relaxing the meal window leaves drinks in Perlis eligible and reveals a result immediately.
    await user.click(screen.getByTestId('relax-meal'));
    const card = await screen.findByTestId('recommendation-card');
    expect(card).toBeInTheDocument();
    const food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.category).toBe('minuman');
    expect(food.states).toContain('perlis');
    expect(food.meals.length).toBeGreaterThan(0);
    expect(screen.queryByTestId('empty-state')).not.toBeInTheDocument();
  });

  it('applies every mode as a hard rule on real catalogue results', async () => {
    weatherFetch(openMeteoPayload({ code: 63, temperature: 27 }));
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();
    await rollAndWait(user);

    await user.click(screen.getByTestId('mode-pokai'));
    expect(screen.getByTestId('mode-pokai')).toHaveAttribute('aria-pressed', 'true');
    let food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.priceMin).toBeLessThanOrEqual(6);
    expect(food.dietary).not.toContain('contains-alcohol');

    await user.click(screen.getByTestId('mode-student'));
    food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.priceMin).toBeLessThanOrEqual(10);
    expect(food.dietary).not.toContain('contains-alcohol');

    await user.click(screen.getByTestId('mode-baru-gaji'));
    food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.priceMax).toBeGreaterThanOrEqual(15);
    expect(['snek', 'kuih', 'pencuci_mulut', 'minuman']).not.toContain(food.category);

    await user.click(screen.getByTestId('mode-hujan'));
    food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.weather).toContain('hujan');

    await user.click(screen.getByTestId('mode-diet-esok'));
    food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(isLightChoice(food)).toBe(true);
    expect(food.dietary).not.toContain('fried');

    await user.click(screen.getByTestId('mode-cuaca'));
    food = findFoodByName(screen.getByTestId('dish-name').textContent);
    // Weather widget loaded rain, so Mode Cuaca must only return rainy-weather dishes.
    expect(food.weather).toContain('hujan');

    // Toggling the active mode off clears it; all dishes are eligible again.
    await user.click(screen.getByTestId('mode-cuaca'));
    expect(screen.getByTestId('mode-cuaca')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('recommendation-card')).toBeInTheDocument();

    // Each mode also produces a distinct "another pick" flow without errors.
    await user.click(screen.getByTestId('reroll-button'));
    const skip = screen.queryByTestId('roulette-skip');
    if (skip) await user.click(skip);
    expect(await screen.findByTestId('recommendation-card')).toBeInTheDocument();
  });

  it('falls back gracefully when weather is unavailable and still lets manual weather drive recommendations', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('network down');
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });

    const widget = screen.getByTestId('weather-widget');
    expect(await within(widget).findByText('Cuaca tak dapat disemak sekarang')).toBeInTheDocument();
    const alert = within(widget).getByRole('alert');
    expect(alert).toHaveTextContent('pilih cuaca secara manual');
    expect(within(widget).queryByText('Live Open-Meteo')).not.toBeInTheDocument();

    // Retrying while still offline calls Open-Meteo again and keeps the calm error state.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await user.click(within(widget).getByRole('button', { name: 'Cuba lagi' }));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(await within(widget).findByText('Cuaca tak dapat disemak sekarang')).toBeInTheDocument();

    await user.click(within(widget).getByRole('button', { name: 'Sejuk' }));
    expect(within(widget).getByRole('button', { name: 'Sejuk' })).toHaveAttribute('aria-pressed', 'true');
    // The manual source label and manual place label both read "Pilihan manual".
    expect(within(widget).getAllByText('Pilihan manual').length).toBeGreaterThanOrEqual(2);
    expect(within(widget).getByTestId('weather-kind')).toHaveTextContent('Sejuk');

    await user.click(screen.getByTestId('mode-cuaca'));
    await rollAndWait(user);
    const food = findFoodByName(screen.getByTestId('dish-name').textContent);
    expect(food.weather).toContain('sejuk');
    expect(within(widget).queryByText('Cuaca tak dapat disemak sekarang')).not.toBeInTheDocument();
  });
});
