import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Food } from '@/types';
import { FOODS } from '@/data/foods';
import { isLightChoice } from '@/lib/recommend';
import { COPY } from '@/lib/i18n';
import { STORAGE_KEYS } from '@/lib/storage';
import { HomePage } from '@/pages/HomePage';
import {
  mockResponse, openMeteoPayload, overpassPayload, readStored, renderPage, SAMPLE_LOCATION, seedOnboarding,
} from '../helpers';

function apiFetch(options: { overpass?: 'ok' | 'fail' | 'custom'; overpassPayload?: unknown; weatherFail?: boolean } = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('https://api.open-meteo.com/')) {
      if (options.weatherFail) throw new TypeError('network down');
      return mockResponse(openMeteoPayload());
    }
    if (url.startsWith('https://overpass-api.de/')) {
      if (options.overpass === 'fail') throw new TypeError('Failed to fetch');
      return mockResponse(options.overpassPayload ?? overpassPayload());
    }
    throw new Error(`Unexpected network call in HomePage test: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const PLACE_PAYLOAD = {
  elements: [
    {
      type: 'node', id: 201, lat: 3.1405, lon: 101.687,
      tags: {
        name: 'KFC Bukit Bintang', amenity: 'fast_food', brand: 'KFC', 'diet:halal': 'yes',
        opening_hours: 'Mo-Su 10:00-22:00', 'addr:street': 'Jalan Bukit Bintang',
      },
    },
    {
      type: 'node', id: 202, lat: 3.141, lon: 101.688,
      tags: { name: "McDonald's Bukit Bintang", amenity: 'fast_food', brand: "McDonald's", 'diet:halal': 'no' },
    },
    {
      type: 'node', id: 203, lat: 3.142, lon: 101.689,
      tags: { name: 'Kopi Corner', amenity: 'cafe', opening_hours: 'Mo-Su 08:00-22:00' },
    },
    {
      type: 'node', id: 204, lat: 3.143, lon: 101.69,
      tags: { name: 'Sushi Zen', amenity: 'restaurant', cuisine: 'japanese', 'diet:halal': 'yes' },
    },
  ],
};

function findFoodByName(name: string | null): Food {
  const match = FOODS.find((item) => item.nameMs === name || item.nameEn === name);
  if (!match) throw new Error(`No catalogue dish named "${name}"`);
  return match;
}

function openAdvanced(): HTMLDetailsElement {
  const details = screen.getByTestId('advanced-filters') as HTMLDetailsElement;
  details.open = true;
  return details;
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
  it('renders the clean location-first hero, loads weather in advanced panel, and settles the roulette on an eligible dish', async () => {
    const fetchMock = apiFetch();
    renderPage(<HomePage />, { route: '/', path: '/' });

    expect(screen.getByRole('heading', { level: 1, name: COPY.ms['h2.title'] })).toBeInTheDocument();
    expect(screen.getByText(COPY.ms['h2.lead'])).toBeInTheDocument();
    expect(screen.getByTestId('hero-roll')).toHaveTextContent(COPY.ms['h2.cta']);
    expect(screen.getByTestId('mode-dish')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('mode-place')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('home-diet-all')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('hero-stats')).not.toBeInTheDocument();
    for (const band of ['under5', '5to10', '10to20', '20to40', 'free']) {
      expect(screen.getByTestId(`budget-${band}`)).toBeInTheDocument();
    }
    expect(screen.queryByTestId('radius-3000')).not.toBeInTheDocument();
    expect(screen.getByTestId('cuisine-discovery')).toBeInTheDocument();
    // Advanced filters and weather are collapsed by default.
    expect((screen.getByTestId('advanced-filters') as HTMLDetailsElement).open).toBe(false);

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
    // Official Google Maps search URL, generated without calling any Google API.
    const gmaps = within(card).getByTestId('dish-gmaps-search');
    expect(gmaps.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(gmaps).toHaveAttribute('target', '_blank');
    expect(gmaps).toHaveAttribute('rel', 'noopener noreferrer');
    // The roulette reels call no AI or extra network APIs.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('skips the roulette, rerolls to another dish, and persists favourites, passport stamps and details', async () => {
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('hero-roll'));
    const firstSkip = screen.queryByTestId('roulette-skip');
    if (firstSkip) await user.click(firstSkip);
    const food = findFoodByName(await screen.findByTestId('dish-name').then((node) => node.textContent));

    const favourite = screen.getByTestId('favourite-button');
    expect(favourite).toHaveAttribute('aria-pressed', 'false');
    await user.click(favourite);
    expect(screen.getByTestId('favourite-button')).toHaveAttribute('aria-pressed', 'true');
    expect(readStored<string[]>(STORAGE_KEYS.favourites)).toEqual([food.id]);
    expect(await screen.findByText(`${food.nameMs} disimpan.`)).toBeInTheDocument();

    const passport = screen.getByTestId('passport-button');
    expect(passport).toHaveAttribute('aria-pressed', 'false');
    await user.click(passport);
    expect(screen.getByTestId('passport-button')).toHaveAttribute('aria-pressed', 'true');
    expect(readStored<string[]>(STORAGE_KEYS.passport)).toEqual([food.id]);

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

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('food-detail-modal')).not.toBeInTheDocument());

    const reroll = screen.getByTestId('reroll-button');
    await user.click(reroll);
    const skip = screen.queryByTestId('roulette-skip');
    if (skip) await user.click(skip);
    await waitFor(() => expect(screen.getByTestId('dish-name').textContent).not.toBe(food.nameMs));
    expect(screen.getByTestId('dish-name').textContent).not.toBe(food.nameMs);
  });

  it('shows an empty state for impossible filters and relaxes one constraint at a time', async () => {
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();
    openAdvanced();

    // Drinks + Perlis + late night has no matches in the catalogue.
    await user.selectOptions(screen.getByTestId('filter-category'), 'minuman');
    await user.selectOptions(screen.getByTestId('filter-state'), 'perlis');
    await user.selectOptions(screen.getByTestId('filter-meal'), 'lewat_malam');
    expect(screen.getByTestId('active-filter-count')).toHaveTextContent('3 aktif');

    await user.click(screen.getByTestId('hero-roll'));
    const empty = await screen.findByTestId('empty-state');
    expect(empty).toBeInTheDocument();
    expect(empty).toHaveTextContent(COPY.ms['h2.noResultsDish']);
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
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();
    openAdvanced();
    await rollAndWait(user);

    await user.click(screen.getByTestId('mode-pokai'));
    expect(screen.getByTestId('mode-pokai')).toHaveAttribute('aria-pressed', 'true');
    let food = await rollAndWait(user);
    expect(food.priceMin).toBeLessThanOrEqual(6);
    expect(food.dietary).not.toContain('contains-alcohol');

    await user.click(screen.getByTestId('mode-student'));
    food = await rollAndWait(user);
    expect(food.priceMin).toBeLessThanOrEqual(10);
    expect(food.dietary).not.toContain('contains-alcohol');

    await user.click(screen.getByTestId('mode-baru-gaji'));
    food = await rollAndWait(user);
    expect(food.priceMax).toBeGreaterThanOrEqual(15);
    expect(['snek', 'kuih', 'pencuci_mulut', 'minuman']).not.toContain(food.category);

    await user.click(screen.getByTestId('mode-hujan'));
    food = await rollAndWait(user);
    expect(food.weather).toContain('hujan');

    await user.click(screen.getByTestId('mode-diet-esok'));
    food = await rollAndWait(user);
    expect(isLightChoice(food)).toBe(true);
    expect(food.dietary).not.toContain('fried');

    await user.click(screen.getByTestId('mode-cuaca'));
    food = await rollAndWait(user);
    // Weather widget loaded rain, so Mode Cuaca must only return rainy-weather dishes.
    expect(food.weather).toContain('hujan');

    // Toggling the active mode off clears it; all dishes are eligible again.
    await user.click(screen.getByTestId('mode-cuaca'));
    expect(screen.getByTestId('mode-cuaca')).toHaveAttribute('aria-pressed', 'false');
    await rollAndWait(user);
    expect(screen.getByTestId('recommendation-card')).toBeInTheDocument();

    // Each mode also produces a distinct "another pick" flow without errors.
    await user.click(screen.getByTestId('reroll-button'));
    const skip = screen.queryByTestId('roulette-skip');
    if (skip) await user.click(skip);
    expect(await screen.findByTestId('recommendation-card')).toBeInTheDocument();
  });

  it('falls back gracefully when weather is unavailable and still lets manual weather drive recommendations', async () => {
    const fetchMock = apiFetch({ weatherFail: true });
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    openAdvanced();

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
    expect(within(widget).getAllByText('Pilihan manual').length).toBeGreaterThanOrEqual(2);
    expect(within(widget).getByTestId('weather-kind')).toHaveTextContent('Sejuk');

    await user.click(screen.getByTestId('mode-cuaca'));
    const food = await rollAndWait(user);
    expect(food.weather).toContain('sejuk');
    expect(within(widget).queryByText('Cuaca tak dapat disemak sekarang')).not.toBeInTheDocument();
  });
});

describe('HomePage v0.2 dietary preference, budgets and cuisine discovery', () => {
  it('applies Halal and Non-Halal as hard dish filters and never relaxes them', async () => {
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    expect(screen.queryByTestId('home-allow-reported')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('home-diet-halal'));
    expect(screen.getByTestId('home-diet-halal')).toHaveAttribute('aria-pressed', 'true');
    expect(readStored<string>(STORAGE_KEYS.dietaryPreference)).toBe('halal');
    const allowReported = screen.getByTestId('home-allow-reported');
    expect(allowReported).not.toBeChecked();
    await user.click(allowReported);
    expect(readStored<boolean>(STORAGE_KEYS.allowReportedHalal)).toBe(true);

    const halalFood = await rollAndWait(user);
    expect(halalFood.halalGuidance).toBe('no_non_halal_ingredients');
    expect(screen.getByTestId('dish-halal-guidance')).toBeInTheDocument();
    // Changing a filter invalidates the shown result instead of displaying a stale dish.
    await user.click(screen.getByTestId('home-diet-non_halal'));
    expect(screen.queryByTestId('recommendation-card')).not.toBeInTheDocument();
    expect(readStored<string>(STORAGE_KEYS.dietaryPreference)).toBe('non_halal');
    expect(readStored<boolean>(STORAGE_KEYS.allowReportedHalal)).toBe(false);
    const nonHalalFood = await rollAndWait(user);
    expect(nonHalalFood.halalGuidance).toBe('contains_non_halal');
    expect(nonHalalFood.dietary.some((tag) => ['contains-pork', 'contains-wild-boar', 'contains-alcohol'].includes(tag))).toBe(true);

    await user.click(screen.getByTestId('home-diet-all'));
    const anyFood = await rollAndWait(user);
    expect(anyFood.id).toBeTruthy();
  });

  it('offers budget bands and cuisine discovery that filter the catalogue', async () => {
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('budget-under5'));
    let food = await rollAndWait(user);
    expect(food.priceMin).toBeLessThanOrEqual(5);
    expect(screen.getByTestId('budget-under5')).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByTestId('budget-20to40'));
    food = await rollAndWait(user);
    expect(food.priceMax).toBeGreaterThanOrEqual(20);
    expect(food.priceMin).toBeLessThanOrEqual(40);

    await user.click(screen.getByTestId('budget-free'));
    await user.click(screen.getByTestId('cuisine-japanese'));
    expect(screen.getByTestId('cuisine-japanese')).toHaveAttribute('aria-pressed', 'true');
    food = await rollAndWait(user);
    expect(food.cuisine).toBe('japanese');

    await user.click(screen.getByTestId('cuisine-japanese'));
    expect(screen.getByTestId('cuisine-japanese')).toHaveAttribute('aria-pressed', 'false');
    food = await rollAndWait(user);
    expect(food.id).toBeTruthy();
  });

  it('builds a location-aware official Google Maps search link for dish recommendations', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    const food = await rollAndWait(user);
    const gmaps = screen.getByTestId('dish-gmaps-search');
    const href = decodeURIComponent(gmaps.getAttribute('href') ?? '');
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(href).toContain('near 3.14,101.69');
    expect([food.nameMs, food.nameEn].some((name) => href.toLowerCase().includes(name.toLowerCase()))).toBe(true);
    expect(screen.getByTestId('dish-gmaps-nearby')).toHaveAttribute('href', gmaps.getAttribute('href'));
    expect(screen.getByTestId('dish-nearby-link')).toHaveAttribute('href', '/berdekatan');
  });
});

describe('HomePage v0.2 place mode with real nearby establishment discovery', () => {
  it('finds a nearby place from Overpass, shows honest metadata, directions, save and a Google Maps fallback when few results remain', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION, preference: 'all' });
    const fetchMock = apiFetch({ overpassPayload: PLACE_PAYLOAD });
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('mode-place'));
    expect(screen.getByTestId('mode-place')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('radius-3000')).toHaveAttribute('aria-pressed', 'true');
    for (const radius of [1000, 3000, 5000, 10000]) {
      expect(screen.getByTestId(`radius-${radius}`)).toBeInTheDocument();
    }
    // Dish-only controls are hidden in place mode.
    expect(screen.queryByTestId('budget-free')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cuisine-discovery')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('hero-roll'));
    const card = await screen.findByTestId('place-card');
    expect(card).toBeInTheDocument();
    expect(within(card).getByTestId('place-distance')).toHaveTextContent('≈');
    expect(within(card).getByTestId('place-dietary-status')).toBeInTheDocument();
    // No fabricated recipe budget: compatibility is explicitly unknown.
    expect(within(card).getByTestId('place-budget-note')).toHaveTextContent(COPY.ms['near.budgetUnknown']);

    const directions = within(card).getByTestId('place-directions');
    expect(directions.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=3\.\d+%2C101\.\d+/);
    expect(directions).toHaveAttribute('target', '_blank');
    const gmapsSearch = within(card).getByTestId('place-gmaps-search');
    expect(gmapsSearch.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);

    // Save persists locally.
    await user.click(within(card).getByTestId('place-save'));
    expect(within(card).getByTestId('place-save')).toHaveAttribute('aria-pressed', 'true');
    expect(readStored<unknown[]>(STORAGE_KEYS.savedPlaces)).toHaveLength(1);

    // The Overpass request used the stored coarse location and selected radius.
    const overpassCall = fetchMock.mock.calls.find(([url]) => String(url).startsWith('https://overpass-api.de/'));
    expect(overpassCall).toBeDefined();
    const body = decodeURIComponent(String((overpassCall?.[1] as RequestInit).body));
    expect(body).toContain('(around:3000,3.14,101.69)');

    // Four eligible places is enough; the Google Maps fallback strip only appears when fewer than 3 remain.
    expect(screen.queryByTestId('place-gmaps-more')).not.toBeInTheDocument();
  });

  it('enforces Halal mode strictly, explains the empty result, and includes community-reported halal places only after opt-in', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION, preference: 'halal', allowReportedHalal: false });
    apiFetch({ overpassPayload: PLACE_PAYLOAD });
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('mode-place'));
    await user.click(screen.getByTestId('hero-roll'));
    const empty = await screen.findByTestId('place-empty');
    expect(empty).toBeInTheDocument();
    // Reported-halal places are excluded until the user explicitly opts in; unknown and non-halal stay excluded.
    expect(empty.textContent).toContain('Tiada tempat dengan pengesahan halal rasmi');
    expect(within(empty).getByTestId('place-gmaps-fallback').getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);

    await user.click(within(empty).getByTestId('place-allow-reported'));
    expect(readStored<boolean>(STORAGE_KEYS.allowReportedHalal)).toBe(true);
    expect(screen.queryByTestId('place-empty')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('hero-roll'));
    const card = await screen.findByTestId('place-card');
    const status = within(card).getByTestId('place-dietary-status');
    expect(status).toHaveAttribute('data-status', 'reported_halal');
    expect(card).not.toHaveTextContent("McDonald's");
    expect(card).not.toHaveTextContent('Kopi Corner');
    expect(screen.getByTestId('place-gmaps-more')).toBeInTheDocument();
  });

  it('shows only explicitly non-halal places in Non-Halal mode and never classifies unknown as non-halal', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION, preference: 'non_halal' });
    apiFetch({ overpassPayload: PLACE_PAYLOAD });
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('mode-place'));
    await user.click(screen.getByTestId('hero-roll'));
    const card = await screen.findByTestId('place-card');
    expect(card).toHaveTextContent("McDonald's Bukit Bintang");
    expect(within(card).getByTestId('place-dietary-status')).toHaveAttribute('data-status', 'non_halal');
    expect(card).not.toHaveTextContent('Kopi Corner');
    expect(card).not.toHaveTextContent('KFC');
  });

  it('offers a Google Maps fallback when Overpass fails and retries only on demand', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    const fetchMock = apiFetch({ overpass: 'fail' });
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('mode-place'));
    await user.click(screen.getByTestId('hero-roll'));
    const error = await screen.findByTestId('place-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent(COPY.ms['near.errorTitle']);
    const fallback = within(error).getByTestId('place-gmaps-fallback');
    const href = decodeURIComponent(fallback.getAttribute('href') ?? '');
    expect(href).toContain('near 3.14,101.69');

    const overpassCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).startsWith('https://overpass-api.de/')).length;
    expect(overpassCalls()).toBe(1);
    await user.click(within(error).getByTestId('place-retry'));
    await waitFor(() => expect(overpassCalls()).toBe(2));
    expect(await screen.findByTestId('place-error')).toBeInTheDocument();
  });

  it('asks for a location when place mode is used without one instead of guessing', async () => {
    apiFetch();
    const user = userEvent.setup();
    renderPage(<HomePage />, { route: '/', path: '/' });
    await waitForWeather();

    await user.click(screen.getByTestId('mode-place'));
    await user.click(screen.getByTestId('hero-roll'));
    expect(screen.getByTestId('home-location-toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText(COPY.ms['h2.placeNeedsLocation']).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('home-location-gps')).toBeInTheDocument();
    expect(screen.queryByTestId('place-card')).not.toBeInTheDocument();
  });
});
