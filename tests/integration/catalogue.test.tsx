import { describe, expect, it, vi } from 'vitest';
import { within, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FOODS } from '@/data/foods';
import { COPY } from '@/lib/i18n';
import { EMPTY_DIET, passesDiet } from '@/lib/recommend';
import { STORAGE_KEYS } from '@/lib/storage';
import { CataloguePage } from '@/pages/CataloguePage';
import { readStored, renderPage, seedLanguage } from '../helpers';

function resultCounts(): { shown: number; total: number } {
  const text = screen.getByTestId('catalog-results').textContent ?? '';
  const numbers = (text.match(/\d+/g) ?? []).map(Number);
  return { shown: numbers[0] ?? -1, total: numbers[1] ?? -1 };
}

function cardCount(): number {
  return within(screen.getByTestId('catalog-grid')).getAllByRole('article').length;
}

describe('CataloguePage', () => {
  it('paginates the full catalogue 24 at a time and reflects live counts', async () => {
    const user = userEvent.setup();
    renderPage(<CataloguePage />, { route: '/katalog', path: '/katalog' });

    expect(resultCounts()).toEqual({ shown: 24, total: FOODS.length });
    expect(cardCount()).toBe(24);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(COPY.ms['catalog.title']);
    const photoCount = FOODS.filter((food) => food.image !== 'food/fallback.svg').length;
    const fallbackCount = FOODS.length - photoCount;
    expect(screen.getByText(`${photoCount} foto`)).toBeInTheDocument();
    expect(screen.getByText(`${fallbackCount} ilustrasi`)).toBeInTheDocument();

    await user.click(screen.getByTestId('catalog-load-more'));
    expect(resultCounts()).toEqual({ shown: 48, total: FOODS.length });
    expect(cardCount()).toBe(48);
    expect(screen.getByTestId('catalog-load-more')).toBeInTheDocument();
  });

  it('filters by search, category, state and diet, and clears empty results', async () => {
    const user = userEvent.setup();
    renderPage(<CataloguePage />, { route: '/katalog', path: '/katalog' });

    const search = screen.getByRole('searchbox', { name: 'Cari hidangan' });
    await user.type(search, 'laksa');
    const laksa = resultCounts();
    expect(laksa.total).toBeGreaterThan(1);
    expect(laksa.total).toBeLessThan(FOODS.length);
    expect(screen.getByTestId('food-card-laksa-penang')).toBeInTheDocument();
    expect(screen.queryByTestId('food-card-nasi-lemak')).not.toBeInTheDocument();

    // A query with no matches shows the empty state; its CTA resets everything.
    await user.clear(search);
    await user.type(search, 'zzzzzz-tiada');
    expect(resultCounts().total).toBe(0);
    const empty = screen.getByTestId('catalog-empty');
    expect(within(empty).getByText(COPY.ms['catalog.noResultsTitle'])).toBeInTheDocument();
    await user.click(within(empty).getByRole('button'));
    expect(resultCounts()).toEqual({ shown: 24, total: FOODS.length });
    expect(search).toHaveValue('');

    // Category chip: drinks only.
    await user.click(screen.getByRole('button', { name: 'Minuman' }));
    expect(resultCounts().total).toBe(FOODS.filter((food) => food.category === 'minuman').length);
    expect(screen.getByTestId('food-card-teh-tarik')).toBeInTheDocument();
    expect(screen.getByTestId('food-card-lihing')).toBeInTheDocument();
    expect(screen.queryByTestId('food-card-nasi-lemak')).not.toBeInTheDocument();

    // State filter keeps drinks associated with Perlis (nationwide drinks include all states).
    const stateSelect = screen.getByLabelText('Negeri / wilayah');
    await user.selectOptions(stateSelect, 'perlis');
    const expectedDrinksInPerlis = FOODS.filter(
      (food) => food.category === 'minuman' && (food.state === 'perlis' || food.states.includes('perlis')),
    ).length;
    expect(expectedDrinksInPerlis).toBeGreaterThan(0);
    expect(resultCounts().total).toBe(expectedDrinksInPerlis);

    // Clear filters, then apply the vegetarian diet filter.
    await user.click(screen.getByRole('button', { name: COPY.ms['catalog.clear'] }));
    expect(resultCounts().total).toBe(FOODS.length);
    const dietSelect = document.getElementById('catalog-diet');
    expect(dietSelect).not.toBeNull();
    await user.selectOptions(dietSelect!, 'veg');
    const expectedVeg = FOODS.filter((food) => passesDiet(food, { ...EMPTY_DIET, vegetarian: true })).length;
    expect(resultCounts().total).toBe(expectedVeg);
    expect(expectedVeg).toBeGreaterThan(20);
    expect(screen.queryByTestId('food-card-char-kway-teow')).not.toBeInTheDocument();
  });

  it('sorts by price and state without losing dishes', async () => {
    const user = userEvent.setup();
    renderPage(<CataloguePage />, { route: '/katalog', path: '/katalog' });
    const sort = document.getElementById('catalog-sort');
    expect(sort).not.toBeNull();

    await user.selectOptions(sort!, 'priceLow');
    const cheapest = FOODS.reduce((min, food) => Math.min(min, food.priceMin), Number.POSITIVE_INFINITY);
    const firstLow = within(screen.getByTestId('catalog-grid')).getAllByRole('article')[0];
    expect(firstLow).toBeDefined();
    const cheapestFoods = FOODS.filter((food) => food.priceMin === cheapest).map((food) => `food-card-${food.id}`);
    // The first card must be one of the cheapest dishes (ties are ordered by name).
    expect(cheapestFoods).toContain(firstLow?.getAttribute('data-testid'));

    await user.selectOptions(sort!, 'priceHigh');
    const priciest = Math.max(...FOODS.map((food) => food.priceMax));
    const priciestFoods = FOODS.filter((food) => food.priceMax === priciest).map((food) => `food-card-${food.id}`);
    const firstHigh = within(screen.getByTestId('catalog-grid')).getAllByRole('article')[0];
    expect(priciestFoods).toContain(firstHigh?.getAttribute('data-testid'));

    await user.selectOptions(sort!, 'state');
    expect(resultCounts().total).toBe(FOODS.length);
    expect(resultCounts().shown).toBe(24);
  });

  it('honours URL query parameters for shareable filtered catalogue links', async () => {
    renderPage(<CataloguePage />, { route: '/katalog?category=minuman&q=teh', path: '/katalog' });
    expect(screen.getByRole('searchbox', { name: 'Cari hidangan' })).toHaveValue('teh');
    expect(screen.getByRole('button', { name: 'Minuman' })).toHaveAttribute('aria-pressed', 'true');
    const { total } = resultCounts();
    expect(total).toBeGreaterThan(1);
    expect(total).toBeLessThan(FOODS.filter((food) => food.category === 'minuman').length);
    expect(screen.getByTestId('food-card-teh-tarik')).toBeInTheDocument();
    expect(screen.getByTestId('food-card-teh-o')).toBeInTheDocument();
    expect(screen.queryByTestId('food-card-lihing')).not.toBeInTheDocument();
  });

  it('opens the dish detail modal, shows attribution and sources, and saves a favourite', async () => {
    const user = userEvent.setup();
    renderPage(<CataloguePage />, { route: '/katalog', path: '/katalog' });
    await user.type(screen.getByRole('searchbox', { name: 'Cari hidangan' }), 'nasi lemak');
    const card = screen.getByTestId('food-card-nasi-lemak');
    const food = FOODS.find((item) => item.id === 'nasi-lemak')!;

    // The title button opens the modal.
    await user.click(within(card).getAllByRole('button')[0]!);
    const modal = await screen.findByTestId('food-detail-modal');
    expect(within(modal).getByRole('heading', { name: food.nameMs })).toBeInTheDocument();
    expect(within(modal).getByText(food.descMs)).toBeInTheDocument();
    expect(within(modal).getByText(COPY.ms['detail.estimate'])).toBeInTheDocument();
    expect(within(modal).getByText(COPY.ms['detail.estimateNote'])).toBeInTheDocument();

    const links = within(modal).getAllByRole('link').map((link) => link.getAttribute('href'));
    for (const source of food.sources) expect(links).toContain(source.url);
    if (food.image === 'food/fallback.svg') {
      // Nasi Lemak currently ships the original illustration, so no Commons photo is claimed.
      expect(within(modal).getByText(/ilustrasi asal DanexLab/i)).toBeInTheDocument();
      expect(links.join(' ')).not.toContain('commons.wikimedia.org/wiki/File:');
    } else {
      expect(within(modal).getByText(food.imageCredit.author, { exact: false })).toBeInTheDocument();
      expect(links).toContain(food.imageCredit.sourceUrl);
      expect(links).toContain(food.imageCredit.licenseUrl);
    }

    await user.click(within(modal).getByRole('button', { name: COPY.ms['detail.favouriteAdd'] }));
    expect(readStored<string[]>(STORAGE_KEYS.favourites)).toEqual(['nasi-lemak']);
    expect(within(modal).getByRole('button', { name: COPY.ms['detail.favouriteRemove'] })).toHaveAttribute('aria-pressed', 'true');

    // Backdrop click closes the modal.
    await user.click(screen.getByTestId('modal-backdrop'));
    expect(screen.queryByTestId('food-detail-modal')).not.toBeInTheDocument();
  });

  it('shares a dish card with copyable, attributed share text', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    try {
      renderPage(<CataloguePage />, { route: '/katalog?q=nasi%20lemak', path: '/katalog' });
      const card = screen.getByTestId('food-card-nasi-lemak');
      await user.click(within(card).getAllByRole('button')[0]!);
      const modal = await screen.findByTestId('food-detail-modal');
      await user.click(within(modal).getByRole('button', { name: COPY.ms['detail.share'] }));

      const share = await screen.findByTestId('share-modal');
      const textarea = within(share).getByLabelText(COPY.ms['share.copy']);
      const shareText = (textarea as HTMLTextAreaElement).value;
      expect(shareText).toContain('Nasi Lemak');
      expect(shareText).toContain('RM');
      expect(shareText).toMatch(/http:\/\/localhost/);
      expect(shareText).toContain('#/');

      const copyButton = within(share).getAllByRole('button').find((button) => button.textContent?.includes(COPY.ms['share.copy']));
      expect(copyButton).toBeDefined();
      await user.click(copyButton!);
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText.mock.calls[0]?.[0]).toBe(shareText);
      expect(await within(share).findByText(COPY.ms['share.copied'])).toBeInTheDocument();

      await user.keyboard('{Escape}');
      expect(screen.queryByTestId('share-modal')).not.toBeInTheDocument();
      expect(screen.getByTestId('food-detail-modal')).toBeInTheDocument();
    } finally {
      if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('renders English search and results labels when the stored language is English', async () => {
    seedLanguage('en');
    const user = userEvent.setup();
    renderPage(<CataloguePage />, { route: '/katalog', path: '/katalog' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(COPY.en['catalog.title']);
    expect(resultCounts()).toEqual({ shown: 24, total: FOODS.length });
    expect(screen.getByTestId('catalog-results')).toHaveTextContent(`24 of ${FOODS.length} dishes`);

    const search = screen.getByRole('searchbox', { name: 'Search dishes' });
    await user.type(search, 'coconut');
    const expected = FOODS.filter((food) =>
      [food.nameMs, food.nameEn, food.descMs, food.descEn, food.id, ...food.community].join(' ').toLowerCase().includes('coconut'),
    ).length;
    expect(expected).toBeGreaterThan(1);
    expect(resultCounts().total).toBe(expected);

    // Search also matches English names, so a Malay-default dish can be found by its English name.
    await user.clear(search);
    await user.type(search, 'nasi lemak');
    expect(screen.getByTestId('food-card-nasi-lemak')).toBeInTheDocument();
    expect(resultCounts().total).toBeLessThan(FOODS.length);
  });
});
