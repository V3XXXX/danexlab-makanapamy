import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/App';
import { AppProvider } from '@/context/AppContext';
import { COPY } from '@/lib/i18n';
import { STORAGE_KEYS } from '@/lib/storage';
import { mockResponse, openMeteoPayload, readStored, seedOnboarding, seedStorage } from '../helpers';

function stubWeather() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith('https://api.open-meteo.com/')) return mockResponse(openMeteoPayload());
    throw new Error(`Unexpected network call: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderApp(hash = '#/', options: { seed?: boolean } = {}) {
  if (options.seed !== false) seedOnboarding();
  window.location.hash = hash;
  return render(
    <AppProvider>
      <App />
    </AppProvider>,
  );
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation');
});

describe('App shell, routing, and global controls', () => {
  it('navigates between hash routes through primary nav, mobile bottom nav, and secondary menu', async () => {
    stubWeather();
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByTestId('hero-roll')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: COPY.ms['nav.skip'] })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(document.documentElement.lang).toBe('ms-MY');

    const mainNav = screen.getByRole('navigation', { name: COPY.ms['nav2.primaryAria'] });
    expect(within(mainNav).getAllByRole('link')).toHaveLength(4);
    expect(within(mainNav).getByRole('link', { name: COPY.ms['nav2.home'] })).toBeInTheDocument();
    expect(within(mainNav).getByRole('link', { name: COPY.ms['nav2.explore'] })).toBeInTheDocument();
    expect(within(mainNav).getByRole('link', { name: COPY.ms['nav2.nearby'] })).toBeInTheDocument();
    expect(within(mainNav).getByRole('link', { name: COPY.ms['nav2.saved'] })).toBeInTheDocument();
    expect(within(mainNav).queryByRole('link', { name: COPY.ms['nav2.passport'] })).not.toBeInTheDocument();

    // Mobile bottom navigation exposes the same four primary destinations.
    const bottomNav = screen.getByRole('navigation', { name: COPY.ms['nav2.mobileAria'] });
    expect(within(bottomNav).getAllByRole('link')).toHaveLength(4);

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav2.explore'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['catalog.title'] })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/katalog');
    expect(within(mainNav).getByRole('link', { name: COPY.ms['nav2.explore'] })).toHaveAttribute('aria-current', 'page');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav2.saved'] }));
    expect(await screen.findByTestId('fav-empty')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/simpanan');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav2.nearby'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['near.title'] })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/berdekatan');

    // Secondary destinations live in the menu: old routes remain bookmarkable.
    const menu = () => user.click(screen.getByRole('button', { name: COPY.ms['nav.menu'] }));
    await menu();
    await user.click(within(screen.getByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).getByRole('link', { name: COPY.ms['nav2.passport'] }));
    expect(await screen.findByTestId('passport-summary')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/pasport');

    await menu();
    await user.click(within(screen.getByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).getByRole('link', { name: COPY.ms['nav2.about'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['about.title'] })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/tentang');

    await menu();
    await user.click(within(screen.getByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).getByRole('link', { name: COPY.ms['nav2.settings'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['set.title'] })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/tetapan');

    await user.click(within(mainNav).getByRole('link', { name: COPY.ms['nav2.home'] }));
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

    expect(document.documentElement.dataset.theme).toBe('light');
    await user.click(screen.getByRole('button', { name: COPY.ms['nav.theme'] }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(readStored<string>(STORAGE_KEYS.theme)).toBe('dark');
    await user.click(screen.getByRole('button', { name: COPY.ms['nav.theme'] }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(readStored<string>(STORAGE_KEYS.theme)).toBe('light');

    await user.click(screen.getByRole('button', { name: new RegExp(COPY.ms['nav.langSwitchLabel']) }));
    expect(document.documentElement.lang).toBe('en-MY');
    expect(readStored<string>(STORAGE_KEYS.lang)).toBe('en');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: COPY.en['nav2.explore'] })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: new RegExp(COPY.en['nav.langSwitchLabel']) }));
    expect(document.documentElement.lang).toBe('ms-MY');
    expect(readStored<string>(STORAGE_KEYS.lang)).toBe('ms');
    expect(screen.getByRole('navigation', { name: COPY.ms['nav2.primaryAria'] })).toBeInTheDocument();
  });

  it('opens and closes the menu with keyboard and pointer access', async () => {
    stubWeather();
    const user = userEvent.setup();
    renderApp();
    await screen.findByTestId('hero-roll');

    const menuButton = screen.getByRole('button', { name: COPY.ms['nav.menu'] });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton).toHaveAttribute('aria-controls', 'mobile-menu');
    expect(screen.queryByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).not.toBeInTheDocument();

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const secondaryNav = screen.getByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] });
    expect(within(secondaryNav).getByRole('link', { name: COPY.ms['nav2.passport'] })).toBeInTheDocument();
    expect(within(secondaryNav).getByRole('link', { name: COPY.ms['nav2.settings'] })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: COPY.ms['nav.menu'] })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: COPY.ms['nav.menu'] }));
    await user.click(within(screen.getByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).getByRole('link', { name: COPY.ms['nav2.about'] }));
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['about.title'] })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: COPY.ms['nav2.secondaryAria'] })).not.toBeInTheDocument();
  });

  it('shows the saved-dish badge and an offline notice driven by browser events', async () => {
    seedStorage({ [STORAGE_KEYS.favourites]: ['nasi-lemak', 'teh-tarik'] });
    stubWeather();
    renderApp();
    await screen.findByTestId('hero-roll');

    const mainNav = screen.getByRole('navigation', { name: COPY.ms['nav2.primaryAria'] });
    const savedLink = within(mainNav).getByRole('link', { name: new RegExp(`^${COPY.ms['nav2.saved']}`) });
    expect(savedLink).toHaveTextContent('2');
    expect(screen.queryByText(COPY.ms['nav.offline'])).not.toBeInTheDocument();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(COPY.ms['nav.offline'])).toBeInTheDocument();

    fireEvent(window, new Event('online'));
    await waitFor(() => expect(screen.queryByText(COPY.ms['nav.offline'])).not.toBeInTheDocument());
  });
});

describe('First-visit onboarding', () => {
  it('shows location then dietary steps without requesting geolocation or preselecting a preference', async () => {
    const fetchMock = stubWeather();
    const geoSpy = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: geoSpy },
    });
    const user = userEvent.setup();
    renderApp('#/', { seed: false });

    const onboarding = screen.getByTestId('onboarding');
    expect(onboarding).toHaveAttribute('data-step', '1');
    expect(screen.getByRole('heading', { level: 1, name: COPY.ms['ob.locationTitle'] })).toBeInTheDocument();
    expect(screen.queryByTestId('hero-roll')).not.toBeInTheDocument();
    expect(geoSpy).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    // Manual selection is local only: no network call and no autocomplete.
    await user.selectOptions(screen.getByTestId('onboarding-manual'), 'kuala-lumpur');
    expect(screen.getByTestId('onboarding-current')).toHaveTextContent('Kuala Lumpur');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(geoSpy).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('onboarding-location-continue'));
    expect(onboarding).toHaveAttribute('data-step', '2');
    expect(screen.getByRole('heading', { level: 1, name: COPY.ms['ob.dietTitle'] })).toBeInTheDocument();
    expect(screen.getByTestId('onboarding-finish')).toBeDisabled();
    for (const option of ['halal', 'non_halal', 'all'] as const) {
      expect(screen.getByTestId(`onboarding-diet-${option}`)).not.toBeChecked();
    }

    await user.click(screen.getByTestId('onboarding-diet-halal'));
    const allowReported = screen.getByTestId('onboarding-allow-reported');
    expect(allowReported).not.toBeChecked();
    expect(screen.getByTestId('onboarding-finish')).toBeEnabled();
    await user.click(screen.getByTestId('onboarding-finish'));

    expect(await screen.findByTestId('hero-roll')).toBeInTheDocument();
    expect(readStored<{ completed: boolean }>(STORAGE_KEYS.onboarding)?.completed).toBe(true);
    expect(readStored<string>(STORAGE_KEYS.dietaryPreference)).toBe('halal');
    expect(readStored<boolean>(STORAGE_KEYS.allowReportedHalal)).toBe(false);
    expect(readStored<{ label: string; lat: number; lon: number }>(STORAGE_KEYS.location)).toMatchObject({
      label: 'Kuala Lumpur', lat: 3.14, lon: 101.69,
    });
    // The home screen reflects the chosen location and preference.
    expect(screen.getByTestId('location-chip')).toHaveTextContent('Kuala Lumpur');
    expect(screen.getByTestId('home-diet-halal')).toHaveAttribute('aria-pressed', 'true');
    expect(geoSpy).not.toHaveBeenCalled();
  });

  it('requests geolocation only after an explicit click, rounds coordinates, and stores the result', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('https://api.open-meteo.com/')) return mockResponse(openMeteoPayload());
      if (url.startsWith('https://nominatim.openstreetmap.org/')) {
        return mockResponse({ address: { suburb: 'Bukit Bintang', state: 'Wilayah Persekutuan Kuala Lumpur' } });
      }
      throw new Error(`Unexpected network call: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const geoSpy = vi.fn((success: PositionCallback) => {
      success({ coords: { latitude: 3.139612, longitude: 101.686912, accuracy: 25 } } as GeolocationPosition);
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: geoSpy },
    });
    const user = userEvent.setup();
    renderApp('#/', { seed: false });

    expect(geoSpy).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('onboarding-gps'));
    await waitFor(() => expect(screen.getByTestId('onboarding-current')).toBeInTheDocument());
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('onboarding-current')).toHaveTextContent('Bukit Bintang');
    const geocodeCall = fetchMock.mock.calls.find(([url]) => String(url).startsWith('https://nominatim.openstreetmap.org/'));
    expect(geocodeCall).toBeDefined();
    expect(String(geocodeCall?.[0])).toContain('lat=3.14');
    expect(String(geocodeCall?.[0])).toContain('lon=101.69');
    expect(String(geocodeCall?.[0])).not.toContain('3.139612');

    await user.click(screen.getByTestId('onboarding-location-continue'));
    await user.click(screen.getByTestId('onboarding-diet-all'));
    await user.click(screen.getByTestId('onboarding-finish'));
    expect(await screen.findByTestId('hero-roll')).toBeInTheDocument();
    expect(readStored<{ lat: number; lon: number; source: string; accuracyM?: number }>(STORAGE_KEYS.location)).toMatchObject({
      source: 'gps', lat: 3.14, lon: 101.69, accuracyM: 25,
    });
    expect(readStored<string>(STORAGE_KEYS.dietaryPreference)).toBe('all');
  });

  it('shows an honest error when geolocation is denied and still allows manual or skip', async () => {
    stubWeather();
    const geoSpy = vi.fn((_success: PositionCallback, error?: PositionErrorCallback | null) => {
      error?.({ code: 1, message: 'denied' } as GeolocationPositionError);
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: geoSpy },
    });
    const user = userEvent.setup();
    renderApp('#/', { seed: false });

    await user.click(screen.getByTestId('onboarding-gps'));
    const alert = await screen.findByTestId('onboarding-error');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(alert).toHaveAttribute('data-error', 'denied');
    expect(alert).toHaveTextContent(COPY.ms['ob.geoDenied']);

    // Continue without location is allowed.
    await user.click(screen.getByTestId('onboarding-location-continue'));
    await user.click(screen.getByTestId('onboarding-diet-all'));
    await user.click(screen.getByTestId('onboarding-finish'));
    expect(await screen.findByTestId('hero-roll')).toBeInTheDocument();
    expect(readStored<unknown>(STORAGE_KEYS.location)).toBeNull();
    expect(screen.getByTestId('location-chip')).toHaveTextContent(COPY.ms['nav2.noLocation']);
  });

  it('lets users change dietary preference and location from Settings and remembers onboarding', async () => {
    seedStorage({});
    stubWeather();
    seedOnboarding();
    const user = userEvent.setup();
    window.location.hash = '#/tetapan';
    render(
      <AppProvider>
        <App />
      </AppProvider>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: COPY.ms['set.title'] })).toBeInTheDocument();
    expect(screen.getByTestId('settings-diet-all')).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByTestId('settings-diet-halal'));
    expect(readStored<string>(STORAGE_KEYS.dietaryPreference)).toBe('halal');
    await user.click(screen.getByTestId('settings-allow-reported'));
    expect(readStored<boolean>(STORAGE_KEYS.allowReportedHalal)).toBe(true);

    await user.click(screen.getByTestId('settings-change-location'));
    await user.selectOptions(screen.getByTestId('settings-location-manual'), 'george-town');
    expect(screen.getByTestId('settings-location')).toHaveTextContent('George Town');
    expect(readStored<{ label: string }>(STORAGE_KEYS.location)?.label).toBe('George Town');

    // Reset onboarding returns the user to the first-visit flow.
    await user.click(screen.getByTestId('settings-reset-onboarding'));
    await user.click(screen.getByTestId('settings-reset-confirm'));
    expect(await screen.findByTestId('onboarding')).toBeInTheDocument();
    expect(readStored<unknown>(STORAGE_KEYS.onboarding)).toBeNull();
  });
});
