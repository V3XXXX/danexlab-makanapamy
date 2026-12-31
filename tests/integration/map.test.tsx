import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { COPY } from '@/lib/i18n';
import { MapPage } from '@/pages/MapPage';
import { STORAGE_KEYS } from '@/lib/storage';
import { mockResponse, overpassPayload, readStored, renderPage } from '../helpers';

vi.mock('leaflet', () => {
  const chainable = () => {
    const obj: Record<string, unknown> = {};
    obj.setView = vi.fn(() => obj);
    obj.addTo = vi.fn(() => obj);
    obj.on = vi.fn(() => obj);
    obj.bindTooltip = vi.fn(() => obj);
    obj.bindPopup = vi.fn(() => obj);
    obj.remove = vi.fn();
    obj.clearLayers = vi.fn();
    obj.invalidateSize = vi.fn();
    return obj;
  };
  const api = {
    map: vi.fn(() => chainable()),
    tileLayer: vi.fn(() => chainable()),
    layerGroup: vi.fn(() => chainable()),
    divIcon: vi.fn(() => ({})),
    marker: vi.fn(() => chainable()),
  };
  return { ...api, default: api };
});

function overpassFetch(handler?: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (handler) return handler(url, init);
    if (url.includes('/api/interpreter')) return mockResponse(overpassPayload());
    throw new Error(`Unexpected URL: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function stubGeolocation(impl: (success: PositionCallback, error?: PositionErrorCallback | null) => void) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: vi.fn(impl) },
  });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation');
});

describe('MapPage privacy and explicit search flow', () => {
  it('never auto-fetches Overpass or geolocation; only an explicit search calls the API', async () => {
    const fetchMock = overpassFetch();
    const geoSpy = vi.fn();
    stubGeolocation(geoSpy);
    const user = userEvent.setup();
    renderPage(<MapPage />, { route: '/peta', path: '/peta' });

    expect(screen.getByTestId('map-controls')).toBeInTheDocument();
    expect(screen.getByTestId('map-prompt')).toHaveTextContent(COPY.ms['map.emptyOverlay']);
    // Local dish ideas are grounded in the catalogue and honestly labelled.
    const local = screen.getByTestId('map-local-dishes');
    expect(local).toHaveTextContent(COPY.ms['map.localTitle']);
    expect(local).toHaveTextContent(COPY.ms['map.localNote']);
    expect(within(local).getAllByRole('listitem')).toHaveLength(4);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(geoSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('danex.makanapamy.v1.map.lastArea')).toBeNull();

    // The Leaflet map initialises lazily and the "map not ready" overlay disappears.
    await waitFor(() => expect(screen.queryByText(COPY.ms['map.emptyMapTitle'])).not.toBeInTheDocument());

    await user.click(screen.getByTestId('search-area'));
    const results = await screen.findByTestId('map-results');
    expect(results).toHaveTextContent('2 tempat makan dijumpai');
    const list = screen.getByTestId('map-place-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText('Kopi Corner')).toBeInTheDocument();
    expect(within(list).getByText('Warung Nasi Lemak Ali')).toBeInTheDocument();
    expect(results).toHaveTextContent(COPY.ms['map.sourceLive']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(geoSpy).not.toHaveBeenCalled();

    const call = fetchMock.mock.calls[0] as unknown[];
    const init = call[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(decodeURIComponent(String(init.body))).toContain('(around:2000,3.14,101.69)');

    // Kind filter narrows the list without another network request.
    const filterGroup = within(results).getByRole('group');
    await user.click(within(filterGroup).getByRole('button', { name: COPY.ms['map.filterCafe'] }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('Kopi Corner')).toBeInTheDocument();
    expect(within(results).getByText('1 tempat makan dijumpai')).toBeInTheDocument();
    await user.click(within(filterGroup).getByRole('button', { name: COPY.ms['map.filterAll'] }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);

    // A second search within the cache TTL is served locally and labelled as cache.
    await user.click(screen.getByTestId('search-area'));
    await waitFor(() => expect(screen.getByTestId('map-results')).toHaveTextContent(COPY.ms['map.sourceCache']));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Choosing another preset updates the area, clears the stale result list and persists the area.
    await user.click(screen.getByRole('button', { name: COPY.ms['weather.placePenang'] }));
    expect(screen.getByTestId('map-prompt')).toBeInTheDocument();
    expect(screen.queryByTestId('map-results')).not.toBeInTheDocument();
    expect(screen.getByTestId('map-local-dishes')).toHaveTextContent(COPY.ms['weather.placePenang']);
    expect(readStored<string>(STORAGE_KEYS.mapLastArea)).toBe('penang');
  });

  it('shows the no-results state when Overpass returns no named places', async () => {
    overpassFetch(async () => mockResponse({ elements: [] }));
    const user = userEvent.setup();
    renderPage(<MapPage />, { route: '/peta', path: '/peta' });
    await user.click(screen.getByTestId('search-area'));
    expect(await screen.findByTestId('map-no-results')).toHaveTextContent(COPY.ms['map.noResults']);
    expect(screen.queryByTestId('map-place-list')).not.toBeInTheDocument();
    expect(screen.getByTestId('map-results')).toHaveTextContent('0 tempat makan dijumpai');
  });

  it('shows a calm error with the local dish list when the Overpass request fails, and retries only on demand', async () => {
    const fetchMock = overpassFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const user = userEvent.setup();
    renderPage(<MapPage />, { route: '/peta', path: '/peta' });
    await user.click(screen.getByTestId('search-area'));

    const error = await screen.findByTestId('map-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent(COPY.ms['map.errorTitle']);
    expect(error).toHaveTextContent(COPY.ms['map.errorBody']);
    // Only the single configured Overpass endpoint is called; there is no automatic mirror rotation.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('overpass-api.de');
    expect(screen.getByTestId('map-local-dishes')).toBeInTheDocument();
    expect(screen.queryByTestId('map-results')).not.toBeInTheDocument();

    await user.click(within(error).getByRole('button', { name: COPY.ms['map.retry'] }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId('map-error')).toBeInTheDocument();
  });

  it('reports an offline state without calling the network', async () => {
    const fetchMock = overpassFetch();
    const onlineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      const user = userEvent.setup();
      renderPage(<MapPage />, { route: '/peta', path: '/peta' });
      await user.click(screen.getByTestId('search-area'));
      const error = await screen.findByTestId('map-error');
      expect(error).toHaveTextContent(COPY.ms['map.offlineBody']);
      expect(fetchMock).not.toHaveBeenCalled();
      // Even retry stays offline and does not call Overpass.
      await user.click(within(error).getByRole('button', { name: COPY.ms['map.retry'] }));
      await waitFor(() => expect(screen.getByTestId('map-error')).toHaveTextContent(COPY.ms['map.offlineBody']));
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      onlineSpy.mockRestore();
    }
  });

  it('explains a denied geolocation without searching, then uses coordinates after permission when allowed', async () => {
    // 1) Denied permission: friendly message, no Overpass call.
    stubGeolocation((_success, error) => {
      error?.({ code: 1, message: 'denied' } as GeolocationPositionError);
    });
    let fetchMock = overpassFetch();
    const user = userEvent.setup();
    const first = renderPage(<MapPage />, { route: '/peta', path: '/peta' });
    await user.click(screen.getByTestId('use-my-location'));
    const geoError = await screen.findByTestId('geo-error');
    expect(geoError).toHaveAttribute('role', 'alert');
    expect(geoError).toHaveTextContent(COPY.ms['map.deniedTitle']);
    expect(geoError).toHaveTextContent(COPY.ms['map.deniedBody']);
    expect(fetchMock).not.toHaveBeenCalled();
    first.unmount();

    // 2) Allowed permission: rounds coordinates, then explicitly searches around them.
    fetchMock = overpassFetch();
    stubGeolocation((success) => {
      success({ coords: { latitude: 3.139612, longitude: 101.686912 } } as GeolocationPosition);
    });
    renderPage(<MapPage />, { route: '/peta', path: '/peta' });
    await user.click(screen.getByTestId('use-my-location'));
    expect(await screen.findByTestId('map-results')).toHaveTextContent('2 tempat makan dijumpai');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = (fetchMock.mock.calls[0] as unknown[])[1] as RequestInit;
    const body = decodeURIComponent(String(init.body));
    expect(body).toContain('(around:2000,3.14,101.69)');
    expect(body).not.toContain('3.139612');
    expect(screen.getByTestId('map-results')).toHaveTextContent(COPY.ms['map.currentLocation']);
    // Local dish list is hidden for raw coordinates because they are not mapped to a state.
    expect(screen.queryByTestId('map-local-dishes')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('map-controls')).getByTestId('use-my-location')).not.toBeDisabled();
  });

  it('re-fetches when the radius changes after a search and shows the new radius label', async () => {
    const fetchMock = overpassFetch();
    const user = userEvent.setup();
    renderPage(<MapPage />, { route: '/peta', path: '/peta' });
    await user.click(screen.getByTestId('search-area'));
    await screen.findByTestId('map-results');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const radiusSelect = screen.getByLabelText(COPY.ms['map.radius']);
    await user.selectOptions(radiusSelect, '5000');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(decodeURIComponent(String(((fetchMock.mock.calls[1] as unknown[])[1] as RequestInit).body))).toContain('(around:5000,3.14,101.69)');
    expect(screen.getByTestId('map-results')).toHaveTextContent('Dalam radius 5 km di sekitar Kuala Lumpur');
  });
});
