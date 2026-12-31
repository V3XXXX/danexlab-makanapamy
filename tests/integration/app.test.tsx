import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/App';
import { AppProvider } from '@/context/AppContext';
import { COPY } from '@/lib/i18n';
import { STORAGE_KEYS } from '@/lib/storage';
import { mockResponse, openMeteoPayload, readStored, seedStorage } from '../helpers';

function stubWeather() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith('https://api.open-meteo.com/')) return mockResponse(openMeteoPayload());
    throw new Error(`Unexpected network call: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderApp(hash = '#/') {
  window.location.hash = hash;
  return render(
    <AppProvider>
      <App />
    </AppProvider>,
  );
}

describe('App shell, routing, and global controls', () => {
  it('navigates between hash routes through the main navigation and keeps skip-link semantics', async () => {
    stubWeather();
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByTestId('hero-roll')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: COPY.ms['nav.skip'] })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(document.documentElement.lang).toBe('ms-MY');

    const mainNav = screen.getByRole('navigation', { name: 'Navigasi utama' });

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav.catalog'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['catalog.title'] })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/katalog');
    expect(within(mainNav).getByRole('link', { name: COPY.ms['nav.catalog'] })).toHaveAttribute('aria-current', 'page');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav.favourites'] }));
    expect(await screen.findByTestId('fav-empty')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/simpanan');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav.passport'] }));
    expect(await screen.findByTestId('passport-summary')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/pasport');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav.about'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['about.title'] })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/tentang');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav.home'] }));
    expect(await screen.findByTestId('hero-roll')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/');
  });

  it('renders the bilingual 404 page for an unknown hash route', async () => {
    stubWeather();
    renderApp('#/tiada-halaman');
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['common.notFoundTitle'] })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: COPY.ms['common.goHome'] })).toHaveAttribute('href', '#/');
  });

  it('toggles language and theme, persisting both and updating the document element', async () => {
    stubWeather();
    const user = userEvent.setup();
    renderApp();
    await screen.findByTestId('hero-roll');

    // Theme starts light in tests (prefers-color-scheme is not dark).
    expect(document.documentElement.dataset.theme).toBe('light');
    await user.click(screen.getByRole('button', { name: COPY.ms['nav.theme'] }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(readStored<string>(STORAGE_KEYS.theme)).toBe('dark');
    // The same control toggles back regardless of the translated label.
    await user.click(screen.getByRole('button', { name: COPY.ms['nav.theme'] }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(readStored<string>(STORAGE_KEYS.theme)).toBe('light');

    // Switch Malay -> English.
    await user.click(screen.getByRole('button', { name: new RegExp(COPY.ms['nav.langSwitchLabel']) }));
    expect(document.documentElement.lang).toBe('en-MY');
    expect(readStored<string>(STORAGE_KEYS.lang)).toBe('en');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: COPY.en['nav.catalog'] })).toBeInTheDocument();

    // Switch English -> Malay.
    await user.click(screen.getByRole('button', { name: new RegExp(COPY.en['nav.langSwitchLabel']) }));
    expect(document.documentElement.lang).toBe('ms-MY');
    expect(readStored<string>(STORAGE_KEYS.lang)).toBe('ms');
    expect(screen.getByRole('navigation', { name: 'Navigasi utama' })).toBeInTheDocument();
  });

  it('opens and closes the mobile menu with keyboard and pointer access', async () => {
    stubWeather();
    const user = userEvent.setup();
    renderApp();
    await screen.findByTestId('hero-roll');

    const menuButton = screen.getByRole('button', { name: COPY.ms['nav.menu'] });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton).toHaveAttribute('aria-controls', 'mobile-menu');
    expect(screen.queryByRole('navigation', { name: 'Navigasi mudah alih' })).not.toBeInTheDocument();

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const mobileNav = screen.getByRole('navigation', { name: 'Navigasi mudah alih' });
    expect(within(mobileNav).getByRole('link', { name: COPY.ms['nav.passport'] })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: 'Navigasi mudah alih' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: COPY.ms['nav.menu'] })).toHaveFocus();

    // Opening and choosing a destination closes the menu and navigates.
    await user.click(screen.getByRole('button', { name: COPY.ms['nav.menu'] }));
    await user.click(within(screen.getByRole('navigation', { name: 'Navigasi mudah alih' })).getByRole('link', { name: COPY.ms['nav.about'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['about.title'] })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navigasi mudah alih' })).not.toBeInTheDocument();
  });

  it('shows the saved-dish badge and an offline notice driven by browser events', async () => {
    seedStorage({ [STORAGE_KEYS.favourites]: ['nasi-lemak', 'teh-tarik'] });
    stubWeather();
    renderApp();
    await screen.findByTestId('hero-roll');

    const mainNav = screen.getByRole('navigation', { name: 'Navigasi utama' });
    const favouritesLink = within(mainNav).getByRole('link', { name: new RegExp(`^${COPY.ms['nav.favourites']}`) });
    expect(favouritesLink).toHaveTextContent('2');
    expect(screen.queryByText(COPY.ms['nav.offline'])).not.toBeInTheDocument();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(COPY.ms['nav.offline'])).toBeInTheDocument();

    fireEvent(window, new Event('online'));
    await waitFor(() => expect(screen.queryByText(COPY.ms['nav.offline'])).not.toBeInTheDocument());
  });
});
