import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { COPY } from '@/lib/i18n';
import { STORAGE_KEYS } from '@/lib/storage';
import { NearbyPage } from '@/pages/NearbyPage';
import { mockResponse, readStored, renderPage, SAMPLE_LOCATION, seedOnboarding } from '../helpers';

const PLACES = {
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

function overpassFetch(handler?: () => Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('https://overpass-api.de/')) {
      return handler ? handler() : mockResponse(PLACES);
    }
    throw new Error(`Unexpected URL: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('NearbyPage real establishment discovery', () => {
  it('never fetches on mount, searches only on demand, filters/sorts locally and invalidates on radius or location change', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    const fetchMock = overpassFetch();
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });

    expect(screen.getByTestId('nearby-location')).toHaveTextContent('Kuala Lumpur');
    expect(screen.getByTestId('nearby-radius-3000')).toHaveAttribute('aria-pressed', 'true');
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('nearby-search'));
    const list = await screen.findByTestId('nearby-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByTestId('nearby-count')).toHaveTextContent('4 tempat dalam 3 km');
    expect(screen.getByTestId('nearby-source')).toHaveTextContent(COPY.ms['near.sourceLive']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(decodeURIComponent(String(init.body))).toContain('(around:3000,3.14,101.69)');

    // Default sort is recommended; switching to nearest orders by straight-line distance.
    await user.selectOptions(screen.getByTestId('nearby-sort'), 'nearest');
    const items = within(screen.getByTestId('nearby-list')).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent("McDonald's Bukit Bintang");
    expect(items[1]).toHaveTextContent('Kopi Corner');

    // Kind filter narrows locally without another request.
    await user.selectOptions(screen.getByTestId('nearby-kind'), 'fast_food');
    expect(within(screen.getByTestId('nearby-list')).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByTestId('nearby-count')).toHaveTextContent('2 tempat dalam 3 km');
    await user.selectOptions(screen.getByTestId('nearby-kind'), 'all');

    // Cuisine text matches only OSM tags/name/brand/kind.
    await user.type(screen.getByTestId('nearby-cuisine'), 'japanese');
    expect(within(screen.getByTestId('nearby-list')).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Sushi Zen')).toBeInTheDocument();
    await user.clear(screen.getByTestId('nearby-cuisine'));

    // Changing radius invalidates old results; nothing stale is shown as live until a new search.
    await user.click(screen.getByTestId('nearby-radius-5000'));
    expect(screen.queryByTestId('nearby-list')).not.toBeInTheDocument();
    expect(screen.queryByTestId('nearby-count')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('nearby-search'));
    await screen.findByTestId('nearby-list');
    const secondInit = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(decodeURIComponent(String(secondInit.body))).toContain('(around:5000,3.14,101.69)');

    // Changing location also clears results.
    await user.click(screen.getByTestId('nearby-change-location'));
    await user.selectOptions(screen.getByTestId('nearby-location-manual'), 'george-town');
    expect(screen.queryByTestId('nearby-list')).not.toBeInTheDocument();
    expect(screen.getByTestId('nearby-location')).toHaveTextContent('George Town');
    expect(readStored<{ label: string }>(STORAGE_KEYS.location)?.label).toBe('George Town');
  });

  it('enforces Halal mode strictly, explains limited OSM data, and includes reported places only after opt-in', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION, preference: 'halal', allowReportedHalal: false });
    overpassFetch();
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });

    expect(screen.getByTestId('nearby-allow-reported')).not.toBeChecked();
    await user.click(screen.getByTestId('nearby-search'));
    const empty = await screen.findByTestId('nearby-empty');
    expect(empty).toHaveTextContent('Tiada tempat dengan pengesahan halal rasmi');
    // Google Maps is offered as an extra fallback search link, not as verified data.
    const fallback = within(empty).getByTestId('nearby-gmaps-fallback');
    expect(decodeURIComponent(fallback.getAttribute('href') ?? '')).toContain('restaurant near 3.14,101.69');
    expect(fallback).toHaveAttribute('target', '_blank');

    // Explicit opt-in reveals community-reported OSM halal tags only; unknown/non-halal stay excluded.
    await user.click(within(empty).getByTestId('nearby-allow-reported-empty'));
    const list = await screen.findByTestId('nearby-list');
    const cards = within(list).getAllByTestId('place-card');
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(within(card).getByTestId('place-dietary-status')).toHaveAttribute('data-status', 'reported_halal');
    }
    expect(list).not.toHaveTextContent("McDonald's");
    expect(list).not.toHaveTextContent('Kopi Corner');
    expect(readStored<boolean>(STORAGE_KEYS.allowReportedHalal)).toBe(true);
  });

  it('shows an explicit Non-Halal list containing only places tagged non-halal', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION, preference: 'non_halal' });
    overpassFetch();
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });

    await user.click(screen.getByTestId('nearby-search'));
    const list = await screen.findByTestId('nearby-list');
    const cards = within(list).getAllByTestId('place-card');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent("McDonald's Bukit Bintang");
    expect(within(cards[0]!).getByTestId('place-dietary-status')).toHaveAttribute('data-status', 'non_halal');
  });

  it('shows a calm error with retry and Google Maps fallback when Overpass fails', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    const fetchMock = overpassFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });

    await user.click(screen.getByTestId('nearby-search'));
    const error = await screen.findByTestId('nearby-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent(COPY.ms['near.errorTitle']);
    expect(within(error).getByTestId('nearby-gmaps-fallback').getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    // Single endpoint: no automatic mirror rotation or retry loop.
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.click(within(error).getByTestId('nearby-retry'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId('nearby-error')).toBeInTheDocument();
  });

  it('reports offline without calling the network and never shows cached results as live', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    const fetchMock = overpassFetch();
    const onlineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });

    await user.click(screen.getByTestId('nearby-search'));
    const error = await screen.findByTestId('nearby-error');
    expect(error).toHaveTextContent(COPY.ms['near.offline']);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('nearby-list')).not.toBeInTheDocument();
    onlineSpy.mockRestore();
  });

  it('saves an establishment and exposes official directions links', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    overpassFetch();
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });
    await user.click(screen.getByTestId('nearby-search'));
    const list = await screen.findByTestId('nearby-list');
    const first = within(list).getAllByTestId('place-card')[0]!;
    const directions = within(first).getByTestId('place-directions');
    expect(directions.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    await user.click(within(first).getByTestId('place-save'));
    expect(within(first).getByTestId('place-save')).toHaveAttribute('aria-pressed', 'true');
    const saved = readStored<Array<{ name: string }>>(STORAGE_KEYS.savedPlaces);
    expect(saved).toHaveLength(1);
  });

  it('reveals large nearby result sets progressively instead of rendering every card at once', async () => {
    seedOnboarding({ location: SAMPLE_LOCATION });
    const many = {
      elements: Array.from({ length: 17 }, (_, index) => ({
        type: 'node',
        id: 300 + index,
        lat: 3.1405 + index * 0.0002,
        lon: 101.687 + index * 0.0002,
        tags: { name: `Warung ${index + 1}`, amenity: 'restaurant' },
      })),
    };
    overpassFetch(async () => mockResponse(many));
    const user = userEvent.setup();
    renderPage(<NearbyPage />, { route: '/berdekatan', path: '/berdekatan' });
    await user.click(screen.getByTestId('nearby-search'));
    const list = await screen.findByTestId('nearby-list');
    expect(screen.getByTestId('nearby-count')).toHaveTextContent('17');
    expect(within(list).getAllByRole('listitem')).toHaveLength(12);
    expect(screen.getByTestId('nearby-showing')).toHaveTextContent('Menunjukkan 12 daripada 17 tempat');
    await user.click(screen.getByTestId('nearby-show-more'));
    expect(within(list).getAllByRole('listitem')).toHaveLength(17);
    expect(screen.queryByTestId('nearby-show-more')).not.toBeInTheDocument();
  });
});
