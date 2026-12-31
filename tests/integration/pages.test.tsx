import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FOODS, FOOD_COUNT, DATASET_STATS } from '@/data/foods';
import { STATE_KEYS } from '@/data/meta';
import { COPY } from '@/lib/i18n';
import { STORAGE_KEYS } from '@/lib/storage';
import { FavouritesPage } from '@/pages/FavouritesPage';
import { PassportPage } from '@/pages/PassportPage';
import { AboutPage } from '@/pages/AboutPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { readStored, renderPage, seedLanguage, seedStorage } from '../helpers';

const KL_PRIMARY = FOODS.filter((food) => food.state === 'kuala_lumpur');
const LABUAN_PRIMARY = FOODS.filter((food) => food.state === 'labuan');

describe('FavouritesPage', () => {
  it('lists saved dishes, removes one, asks before clearing, and shows an empty state', async () => {
    seedStorage({ [STORAGE_KEYS.favourites]: ['nasi-lemak', 'teh-tarik'] });
    const user = userEvent.setup();
    renderPage(<FavouritesPage />, { route: '/simpanan', path: '/simpanan' });

    expect(screen.getByTestId('fav-count')).toHaveTextContent('2 hidangan disimpan');
    expect(screen.getByTestId('fav-grid')).toBeInTheDocument();
    expect(within(screen.getByTestId('fav-grid')).getAllByRole('article')).toHaveLength(2);
    expect(screen.getByTestId('food-card-nasi-lemak')).toBeInTheDocument();
    const tehTarik = FOODS.find((food) => food.id === 'teh-tarik')!;
    expect(screen.getByTestId('food-card-teh-tarik')).toBeInTheDocument();

    // Remove one dish from its card.
    await user.click(screen.getByRole('button', { name: `${COPY.ms['fav.remove']}: ${tehTarik.nameMs}` }));
    expect(screen.queryByTestId('food-card-teh-tarik')).not.toBeInTheDocument();
    expect(screen.getByTestId('fav-count')).toHaveTextContent('1 hidangan disimpan');
    expect(readStored<string[]>(STORAGE_KEYS.favourites)).toEqual(['nasi-lemak']);

    // Clearing needs explicit confirmation; cancel keeps the dish.
    await user.click(screen.getByRole('button', { name: COPY.ms['fav.clear'] }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(COPY.ms['fav.clearConfirm']);
    await user.click(screen.getByRole('button', { name: COPY.ms['common.cancel'] }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('food-card-nasi-lemak')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.ms['fav.clear'] }));
    await user.click(screen.getByTestId('fav-clear-confirm'));
    expect(screen.queryByTestId('fav-grid')).not.toBeInTheDocument();
    const empty = screen.getByTestId('fav-empty');
    expect(within(empty).getByText(COPY.ms['fav.emptyTitle'])).toBeInTheDocument();
    expect(within(empty).getByRole('link', { name: COPY.ms['fav.emptyCta'] })).toBeInTheDocument();
    expect(readStored<string[]>(STORAGE_KEYS.favourites)).toEqual([]);
  });

  it('opens a saved dish detail modal and supports removing it from there', async () => {
    seedStorage({ [STORAGE_KEYS.favourites]: ['teh-tarik'] });
    const user = userEvent.setup();
    renderPage(<FavouritesPage />, { route: '/simpanan', path: '/simpanan' });
    await user.click(within(screen.getByTestId('food-card-teh-tarik')).getAllByRole('button')[0]!);
    const modal = await screen.findByTestId('food-detail-modal');
    expect(within(modal).getByRole('heading', { name: 'Teh Tarik' })).toBeInTheDocument();
    await user.click(within(modal).getByRole('button', { name: COPY.ms['detail.favouriteRemove'] }));
    expect(readStored<string[]>(STORAGE_KEYS.favourites)).toEqual([]);
    await user.keyboard('{Escape}');
    expect(screen.getByTestId('fav-empty')).toBeInTheDocument();
  });

  it('ignores unknown stored ids and switches to English copy', () => {
    seedLanguage('en');
    seedStorage({ [STORAGE_KEYS.favourites]: ['nasi-lemak', 'ghost-dish'] });
    renderPage(<FavouritesPage />, { route: '/simpanan', path: '/simpanan' });
    expect(screen.getByTestId('fav-count')).toHaveTextContent('1 dishes saved');
    expect(screen.getByTestId('food-card-nasi-lemak')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(COPY.en['fav.title']);
  });
});

describe('PassportPage', () => {
  it('summarises overall and per-state progress from tried dishes', () => {
    const tried = KL_PRIMARY.slice(0, 2).map((food) => food.id);
    seedStorage({ [STORAGE_KEYS.passport]: tried });
    renderPage(<PassportPage />, { route: '/pasport', path: '/pasport' });

    const triedCount = screen.getByTestId('passport-tried-count');
    expect(triedCount).toHaveTextContent(`2/${FOOD_COUNT}`);
    const expectedVisited = STATE_KEYS.filter((state) =>
      FOODS.some((food) => tried.includes(food.id) && (food.state === state || food.states.includes(state))),
    ).length;
    expect(screen.getByTestId('passport-summary')).toHaveTextContent(
      `${expectedVisited} / ${STATE_KEYS.length} negeri & wilayah dikunjungi`,
    );
    const overall = within(screen.getByTestId('passport-summary')).getByRole('progressbar');
    expect(overall).toHaveAttribute('aria-valuenow', String(Math.round((tried.length / FOOD_COUNT) * 100)));

    // 16 states/FTs plus one nationwide card.
    const stateGrid = screen.getByTestId('passport-states');
    expect(within(stateGrid).getAllByRole('button')).toHaveLength(17);
    for (const state of STATE_KEYS) expect(screen.getByTestId(`passport-state-${state}`)).toBeInTheDocument();
    expect(screen.getByTestId('passport-state-nationwide')).toBeInTheDocument();

    // Default selection: Kuala Lumpur shows only its primary dishes.
    const region = screen.getByTestId('passport-region');
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent('W.P. Kuala Lumpur');
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(KL_PRIMARY.length);
    expect(screen.getByTestId(`food-card-${tried[0]}`)).toBeInTheDocument();

    // Per-state progress bar reflects tried / total.
    const klCard = screen.getByTestId('passport-state-kuala_lumpur');
    const klProgress = within(klCard).getByRole('progressbar');
    expect(klProgress).toHaveAttribute('aria-valuenow', String(Math.round((2 / KL_PRIMARY.length) * 100)));
  });

  it('marks dishes as tried, filters by tried state, and persists to storage', async () => {
    const user = userEvent.setup();
    renderPage(<PassportPage />, { route: '/pasport', path: '/pasport' });
    expect(screen.getByTestId('passport-tried-count')).toHaveTextContent(`0/${FOOD_COUNT}`);

    // Select Perlis and mark its first dish as tried.
    await user.click(screen.getByTestId('passport-state-perlis'));
    const region = screen.getByTestId('passport-region');
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent('Perlis');
    const perlisDishes = FOODS.filter((food) => food.state === 'perlis');
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(perlisDishes.length);
    const firstDish = perlisDishes[0]!;
    const firstCard = screen.getByTestId(`food-card-${firstDish.id}`);
    const markButton = within(firstCard).getByRole('button', { name: COPY.ms['passport.markTried'] });
    await user.click(markButton);
    expect(readStored<string[]>(STORAGE_KEYS.passport)).toEqual([firstDish.id]);
    expect(screen.getByTestId('passport-tried-count')).toHaveTextContent(`1/${FOOD_COUNT}`);
    expect(within(screen.getByTestId(`food-card-${firstDish.id}`)).getByRole('button', { name: COPY.ms['passport.markUntried'] })).toHaveAttribute('aria-pressed', 'true');

    // Filter to tried only: just the marked dish remains in the region grid.
    const filters = within(region).getByRole('group');
    await user.click(within(filters).getByRole('button', { name: COPY.ms['passport.filterTried'] }));
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(1);
    await user.click(within(filters).getByRole('button', { name: COPY.ms['passport.filterUntried'] }));
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(perlisDishes.length - 1);
    await user.click(within(filters).getByRole('button', { name: COPY.ms['passport.filterAll'] }));
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(perlisDishes.length);

    // Mark it untried again via the card toggle.
    const marked = within(screen.getByTestId(`food-card-${firstDish.id}`)).getByRole('button', { name: COPY.ms['passport.markUntried'] });
    await user.click(marked);
    expect(readStored<string[]>(STORAGE_KEYS.passport)).toEqual([]);
    expect(screen.getByTestId('passport-tried-count')).toHaveTextContent(`0/${FOOD_COUNT}`);
  });

  it('shows regional completion and a nationwide section, then resets after confirmation', async () => {
    const user = userEvent.setup();
    seedStorage({ [STORAGE_KEYS.passport]: LABUAN_PRIMARY.map((food) => food.id) });
    renderPage(<PassportPage />, { route: '/pasport', path: '/pasport' });
    expect(LABUAN_PRIMARY.length).toBeGreaterThan(0);

    const labuan = screen.getByTestId('passport-state-labuan');
    expect(labuan).toHaveTextContent(COPY.ms['passport.visited']);
    const labuanProgress = within(labuan).getByRole('progressbar');
    expect(labuanProgress).toHaveAttribute('aria-valuenow', '100');

    await user.click(labuan);
    const region = screen.getByTestId('passport-region');
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent('W.P. Labuan');
    expect(within(region).getByText(COPY.ms['passport.stateDone'])).toBeInTheDocument();

    // Nationwide section lists nationwide staples.
    await user.click(screen.getByTestId('passport-state-nationwide'));
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent(COPY.ms['passport.nationwideTitle']);
    const nationwideCount = FOODS.filter((food) => food.state === 'nationwide').length;
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(nationwideCount);
    expect(screen.queryByTestId('passport-state-nationwide')).toBeInTheDocument();
    expect(screen.getByTestId('passport-state-nationwide')).toHaveAttribute('aria-pressed', 'true');

    // Reset must be confirmed and clears every stamp.
    await user.click(screen.getByRole('button', { name: COPY.ms['passport.reset'] }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(COPY.ms['passport.resetConfirm']);
    await user.click(screen.getByTestId('passport-reset-confirm'));
    expect(readStored<string[]>(STORAGE_KEYS.passport)).toEqual([]);
    expect(screen.getByTestId('passport-tried-count')).toHaveTextContent(`0/${FOOD_COUNT}`);
    expect(screen.getByTestId('passport-summary')).toHaveTextContent(`0 / ${STATE_KEYS.length} negeri & wilayah dikunjungi`);
    expect(within(screen.getByTestId('passport-summary')).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('falls back to associated dishes for a territory without a primary dish and shows no-dishes state', async () => {
    const user = userEvent.setup();
    renderPage(<PassportPage />, { route: '/pasport', path: '/pasport' });

    // Putrajaya currently has no primary dish; its passport page uses dishes explicitly associated with it.
    await user.click(screen.getByTestId('passport-state-putrajaya'));
    const region = screen.getByTestId('passport-region');
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent('W.P. Putrajaya');
    const associated = FOODS.filter((food) => food.state !== 'nationwide' && food.states.includes('putrajaya'));
    expect(associated.length).toBeGreaterThan(0);
    expect(within(region).getByTestId('passport-grid').children).toHaveLength(associated.length);

    // Filtering by "Tried" with nothing tried yields the supportive empty state.
    await user.click(within(within(region).getByRole('group')).getByRole('button', { name: COPY.ms['passport.filterTried'] }));
    expect(within(region).queryByTestId('passport-grid')).not.toBeInTheDocument();
    expect(within(region).getByText(COPY.ms['passport.noDishes'])).toBeInTheDocument();
    // Both the filter chip and the empty-state reset button read "Semua"; click the filter chip.
    const regionFilters = within(region).getByRole('group');
    await user.click(within(regionFilters).getByRole('button', { name: COPY.ms['passport.filterAll'] }));
    expect(within(region).getByTestId('passport-grid')).toBeInTheDocument();
  });
});

describe('AboutPage', () => {
  it('explains the project, links repository documents, and lists every photo credit on demand', async () => {
    const user = userEvent.setup();
    renderPage(<AboutPage />, { route: '/tentang', path: '/tentang' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(COPY.ms['about.title']);
    for (const key of ['about.storyTitle', 'about.rulesTitle', 'about.privacyTitle', 'about.honestyTitle', 'about.aiTitle'] as const) {
      expect(screen.getByRole('heading', { name: COPY.ms[key] })).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { name: COPY.ms['about.aiTitle'] })).toBeInTheDocument();
    expect(screen.getAllByText(/Danish Asyraf/).length).toBeGreaterThan(0);

    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    for (const file of ['CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md', 'BRANDING.md', 'THIRD_PARTY_NOTICES.md', 'docs/CREDITS.md']) {
      expect(links).toContain(`https://github.com/danexlab/danexlab-makanapamy/blob/main/${file}`);
    }

    const credits = screen.getByTestId('credits-section');
    // Two <ul> lists are not used for fallbacks; credits-list only holds photo credits.
    expect(within(credits).getByTestId('credits-list').children).toHaveLength(12);
    expect(credits).toHaveTextContent(COPY.ms['about.creditsLead'].replace('{photos}', String(DATASET_STATS.withPhotos)).replace('{fallbacks}', String(DATASET_STATS.fallback)));

    const showAll = screen.getByTestId('credits-show-all');
    await user.click(showAll);
    expect(screen.queryByTestId('credits-show-all')).not.toBeInTheDocument();
    expect(within(credits).getByTestId('credits-list').children).toHaveLength(DATASET_STATS.withPhotos);
    expect(credits).toHaveTextContent(COPY.ms['about.creditsCount'].replace('{shown}', String(DATASET_STATS.withPhotos)).replace('{total}', String(DATASET_STATS.withPhotos)));

    // Every credited photo has an outbound Commons source and licence link.
    const creditLinks = within(credits).getByTestId('credits-list').querySelectorAll('a');
    expect(creditLinks.length).toBe(DATASET_STATS.withPhotos * 2);
    for (const link of creditLinks) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/(commons\.wikimedia\.org|creativecommons\.org)\//);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }

    // All fallback dish names are disclosed.
    const fallbackFoods = FOODS.filter((food) => food.image === 'food/fallback.svg');
    expect(fallbackFoods).toHaveLength(DATASET_STATS.fallback);
    for (const food of fallbackFoods.slice(0, 5)) expect(credits).toHaveTextContent(food.nameMs);

    expect(screen.getByRole('link', { name: COPY.ms['about.backHome'] })).toBeInTheDocument();
  });

  it('renders English copy and honest photo/fallback counts', () => {
    seedLanguage('en');
    renderPage(<AboutPage />, { route: '/tentang', path: '/tentang' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(COPY.en['about.title']);
    expect(screen.getByRole('heading', { name: COPY.en['about.aiTitle'] })).toBeInTheDocument();
    expect(screen.getByTestId('credits-section')).toHaveTextContent(
      COPY.en['about.creditsLead'].replace('{photos}', String(DATASET_STATS.withPhotos)).replace('{fallbacks}', String(DATASET_STATS.fallback)),
    );
    expect(screen.getByText(new RegExp(`${FOOD_COUNT} dishes`))).toBeInTheDocument();
  });
});

describe('NotFoundPage', () => {
  it('offers clear ways back home, to the catalogue, and to the map', () => {
    renderPage(<NotFoundPage />, { route: '/tiada', path: '*' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(COPY.ms['common.notFoundTitle']);
    expect(screen.getByRole('link', { name: COPY.ms['common.goHome'] })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: COPY.ms['nav.catalog'] })).toHaveAttribute('href', '/katalog');
    expect(screen.getByRole('link', { name: COPY.ms['nav.map'] })).toHaveAttribute('href', '/peta');
  });
});
