import { describe, expect, it, vi } from 'vitest';
import {
  buildOverpassQuery,
  clampRadius,
  fetchNearbyPlaces,
  haversineMeters,
  OVERPASS_ENDPOINTS,
  parseOverpassElements,
  PLACE_RADIUS_MAX,
  PLACE_RADIUS_MIN,
  PLACE_RESULT_LIMIT,
  placesCacheKey,
  PlacesUnavailableError,
  PLACES_TIMEOUT_MS,
  PLACES_TTL_MS,
  sanitizeText,
} from '@/lib/places';
import { storageKey } from '@/lib/storage';
import { mockResponse, overpassPayload } from '../helpers';

function fetchStub(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  return vi.fn(impl) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

const CENTER = { lat: 3.139, lon: 101.6869 };

describe('overpass query hygiene', () => {
  it('clamps and rounds radius to 500m steps inside 0.5–10 km', () => {
    expect(clampRadius(0)).toBe(PLACE_RADIUS_MIN);
    expect(clampRadius(-50)).toBe(500);
    expect(clampRadius(499)).toBe(500);
    expect(clampRadius(750)).toBe(1000);
    expect(clampRadius(1200)).toBe(1000);
    expect(clampRadius(3000)).toBe(3000);
    expect(clampRadius(99_999)).toBe(PLACE_RADIUS_MAX);
    expect(PLACE_RADIUS_MAX).toBe(10_000);
    expect(clampRadius(9999)).toBe(10_000);
    expect(clampRadius(Number.NaN)).toBe(3000);
    expect(clampRadius(Number.POSITIVE_INFINITY)).toBe(3000);
  });

  it('builds a bounded, keyless query around rounded coordinates', () => {
    const query = buildOverpassQuery(3.139123, 101.6869, 1234);
    expect(query).toContain('[out:json][timeout:12]');
    expect(query).toContain('(around:1000,3.14,101.69)');
    expect(query).toContain('amenity');
    expect(query).toContain(`out center ${PLACE_RESULT_LIMIT * 2};`);
    expect(query).not.toContain('3.139123');
    expect(query).not.toMatch(/api[_-]?key|token|secret/i);
    expect(query.length).toBeLessThan(300);
  });

  it('builds stable cache keys from rounded coordinates and radius', () => {
    expect(placesCacheKey(3.139123, 101.6869, 1234)).toBe('places:3.14,101.69,1000');
    expect(placesCacheKey(3.139, 101.6869, 9999)).toBe('places:3.14,101.69,10000');
  });

  it('uses a single public, keyless HTTPS Overpass endpoint and does not rotate mirrors', () => {
    expect(OVERPASS_ENDPOINTS).toHaveLength(1);
    for (const endpoint of OVERPASS_ENDPOINTS) {
      expect(endpoint).toMatch(/^https:\/\//);
      expect(endpoint).toMatch(/\/api\/interpreter$/);
    }
  });
});

describe('distance and sanitising helpers', () => {
  it('computes haversine distances accurately enough for nearby places', () => {
    expect(haversineMeters(3.139, 101.6869, 3.139, 101.6869)).toBe(0);
    const oneDegreeLat = haversineMeters(0, 0, 1, 0);
    expect(oneDegreeLat).toBeGreaterThan(111_000);
    expect(oneDegreeLat).toBeLessThan(111_400);
    const klToPenang = haversineMeters(3.139, 101.6869, 5.4141, 100.3288);
    expect(klToPenang).toBeGreaterThan(290_000);
    expect(klToPenang).toBeLessThan(330_000);
  });

  it('strips control characters, collapses whitespace, caps length and keeps text as plain text', () => {
    expect(sanitizeText('  Warung\u0000  Ali\n\nBistro\t ')).toBe('Warung Ali Bistro');
    expect(sanitizeText('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
    expect(sanitizeText('x'.repeat(200), 20)).toHaveLength(20);
    expect(sanitizeText(undefined)).toBe('');
    expect(sanitizeText(42)).toBe('');
    expect(sanitizeText('   ')).toBe('');
  });
});

describe('parseOverpassElements', () => {
  it('throws a parse error for malformed payloads', () => {
    expect(() => parseOverpassElements(null, CENTER.lat, CENTER.lon, 1000)).toThrow(PlacesUnavailableError);
    expect(() => parseOverpassElements({ elements: 'nope' }, CENTER.lat, CENTER.lon, 1000)).toThrow(PlacesUnavailableError);
    try {
      parseOverpassElements({}, CENTER.lat, CENTER.lon, 1000);
    } catch (error) {
      expect((error as PlacesUnavailableError).code).toBe('parse');
    }
  });

  it('keeps only named, located food places inside the radius and sorts by distance', () => {
    const payload = {
      elements: [
        { type: 'node', id: 1, lat: 3.141, lon: 101.687, tags: { name: 'Far Cafe', amenity: 'cafe' } },
        { type: 'node', id: 2, lat: 3.1391, lon: 101.6869, tags: { name: 'Near Warung', amenity: 'hawker_stall' } },
        { type: 'node', id: 3, lat: 3.1392, lon: 101.687, tags: { name: '   ' } },
        { type: 'node', id: 4, lat: 3.1392, lon: 101.687, tags: { amenity: 'restaurant' } },
        { type: 'node', id: 5, tags: { name: 'No Location' } },
        { type: 'node', id: 6, lat: 3.2, lon: 101.687, tags: { name: 'Too Far' } },
        { type: 'way', id: 7, center: { lat: 3.1393, lon: 101.687 }, tags: { name: 'Food Court', amenity: 'food_court' } },
      ],
    };
    const places = parseOverpassElements(payload, CENTER.lat, CENTER.lon, 1000);
    expect(places.map((place) => place.name)).toEqual(['Near Warung', 'Food Court', 'Far Cafe']);
    expect(places[0]).toMatchObject({ id: 'node/2', kind: 'hawker_stall', distanceM: 11 });
    expect(places[1]).toMatchObject({ id: 'way/7', kind: 'food_court' });
    expect(places[2]?.kind).toBe('cafe');
    expect(places.every((place) => place.distanceM >= 0)).toBe(true);
  });

  it('sanitises remote tags, keeps only safe website URLs, and formats the address', () => {
    const payload = {
      elements: [
        {
          type: 'node',
          id: 10,
          lat: 3.1395,
          lon: 101.687,
          tags: {
            name: '  Restoran <b>Ali</b>\u0007 ',
            amenity: 'restaurant',
            cuisine: 'malaysian; indian',
            'addr:housenumber': '12',
            'addr:street': 'Jalan Bukit Bintang',
            'addr:postcode': '55100',
            'addr:city': 'Kuala Lumpur',
            opening_hours: '24/7',
            website: 'javascript:alert(1)',
            'contact:website': 'https://ali.example/menu',
            phone: '+60 3-1234 5678',
          },
        },
        {
          type: 'node',
          id: 11,
          lat: 3.1396,
          lon: 101.6871,
          tags: { name: 'Bad Link Cafe', amenity: 'unknown_kind', website: 'data:text/html,hi', phone: '\n\t' },
        },
      ],
    };
    const [restaurant, cafe] = parseOverpassElements(payload, CENTER.lat, CENTER.lon, 1000);
    expect(restaurant).toMatchObject({
      name: 'Restoran <b>Ali</b>',
      kind: 'restaurant',
      cuisine: 'malaysian; indian',
      address: '12, Jalan Bukit Bintang, 55100, Kuala Lumpur',
      openingHours: '24/7',
      website: 'https://ali.example/menu',
      phone: '+60 3-1234 5678',
      osmUrl: 'https://www.openstreetmap.org/node/10',
    });
    expect(cafe).toMatchObject({ kind: 'other', osmUrl: 'https://www.openstreetmap.org/node/11' });
    expect(cafe?.website).toBeUndefined();
    expect(cafe?.phone).toBeUndefined();
  });

  it('deduplicates by OSM id and caps results at the configured limit', () => {
    const elements = [
      { type: 'node', id: 1, lat: 3.1391, lon: 101.6869, tags: { name: 'Once', amenity: 'cafe' } },
      { type: 'node', id: 1, lat: 3.1391, lon: 101.6869, tags: { name: 'Duplicate', amenity: 'cafe' } },
    ];
    for (let index = 0; index < 60; index++) {
      const offset = 0.00005 * (index + 1);
      elements.push({
        type: 'node',
        id: 100 + index,
        lat: 0.0001 + CENTER.lat + offset,
        lon: CENTER.lon,
        tags: { name: `Place ${index}`, amenity: 'restaurant' },
      });
    }
    const places = parseOverpassElements({ elements }, CENTER.lat, CENTER.lon, 5000);
    expect(places).toHaveLength(PLACE_RESULT_LIMIT);
    expect(places[0]?.name).toBe('Once');
    expect(new Set(places.map((place) => place.id)).size).toBe(places.length);
    for (let index = 1; index < places.length; index++) {
      expect((places[index]?.distanceM ?? 0)).toBeGreaterThanOrEqual(places[index - 1]?.distanceM ?? 0);
    }
  });
  it('builds a bounded query for restaurants, fast food, cafes, food courts, hawker stalls, bakeries and ice cream', () => {
    const query = buildOverpassQuery(3.139, 101.6869, 10_000);
    for (const kind of ['restaurant', 'fast_food', 'cafe', 'food_court', 'hawker_stall', 'ice_cream']) {
      expect(query).toContain(kind);
    }
    expect(query).toContain('shop');
    expect(query).toContain('bakery');
    expect(query).toContain('(around:10000,3.14,101.69)');
    expect(query).toContain(`out center ${PLACE_RESULT_LIMIT * 2};`);
  });

  it('recognises chain brands and dietary status only from actual OSM tags', () => {
    const payload = {
      elements: [
        {
          type: 'node', id: 21, lat: 3.1391, lon: 101.6869,
          tags: { name: "KFC Bukit Bintang", amenity: 'fast_food', brand: 'KFC', 'diet:halal': 'yes', opening_hours: 'Mo-Su 10:00-22:00' },
        },
        {
          type: 'node', id: 22, lat: 3.1392, lon: 101.687,
          tags: { name: "McDonald's Jalan Bukit Bintang", amenity: 'fast_food', 'diet:halal': 'no' },
        },
        {
          type: 'node', id: 23, lat: 3.1393, lon: 101.6871,
          tags: { name: 'Some Corner Cafe', amenity: 'cafe' },
        },
        {
          type: 'node', id: 24, lat: 3.1394, lon: 101.6872,
          tags: { name: 'Roti Bakery', shop: 'bakery' },
        },
        {
          type: 'node', id: 25, lat: 3.1395, lon: 101.6873,
          tags: { name: 'Ais Krim Sedap', amenity: 'ice_cream' },
        },
        {
          type: 'node', id: 26, lat: 3.1396, lon: 101.6874,
          tags: { name: 'Nasi Padang', amenity: 'restaurant', 'diet:halal': 'yes', 'halal:certified': 'yes' },
        },
      ],
    };
    const places = parseOverpassElements(payload, CENTER.lat, CENTER.lon, 1000);
    const byName = (name: string) => places.find((place) => place.name === name);
    const kfc = byName('KFC Bukit Bintang');
    expect(kfc).toMatchObject({ brand: 'KFC', kind: 'fast_food', dietaryStatus: 'reported_halal' });
    expect(kfc?.dietaryEvidence).toContain('diet:halal=yes');
    // OSM tags are community reports only, never official verification.
    expect(byName('Nasi Padang')?.dietaryStatus).toBe('reported_halal');
    expect(byName("McDonald's Jalan Bukit Bintang")).toMatchObject({ brand: "McDonald's", dietaryStatus: 'non_halal' });
    expect(byName('Some Corner Cafe')).toMatchObject({ dietaryStatus: 'unknown' });
    expect(byName('Some Corner Cafe')?.brand).toBeUndefined();
    expect(byName('Roti Bakery')?.kind).toBe('bakery');
    expect(byName('Ais Krim Sedap')?.kind).toBe('ice_cream');
  });

  it('does not infer brand or halal status from names or cuisine alone', () => {
    const payload = {
      elements: [
        { type: 'node', id: 31, lat: 3.1391, lon: 101.6869, tags: { name: 'Kedai Kopi Cina', amenity: 'restaurant', cuisine: 'chinese' } },
        { type: 'node', id: 32, lat: 3.1392, lon: 101.687, tags: { name: 'Restoran India Muslim', amenity: 'restaurant', cuisine: 'indian' } },
        { type: 'node', id: 33, lat: 3.1393, lon: 101.6871, tags: { name: 'Not KFC6 Store', amenity: 'fast_food' } },
      ],
    };
    const places = parseOverpassElements(payload, CENTER.lat, CENTER.lon, 1000);
    for (const place of places) {
      expect(place.dietaryStatus).toBe('unknown');
      expect(place.brand).toBeUndefined();
    }
  });

  it('deduplicates the same normalized name at nearly the same location across OSM element types', () => {
    const payload = {
      elements: [
        { type: 'node', id: 41, lat: 3.1391, lon: 101.6869, tags: { name: 'Kopi Corner', amenity: 'cafe' } },
        { type: 'way', id: 42, center: { lat: 3.139101, lon: 101.686901 }, tags: { name: '  kopi   corner ', amenity: 'cafe' } },
      ],
    };
    const places = parseOverpassElements(payload, CENTER.lat, CENTER.lon, 1000);
    expect(places).toHaveLength(1);
    expect(places[0]?.id).toBe('node/41');
  });
});

describe('fetchNearbyPlaces', () => {
  it('uses an explicitly injected fallback endpoint after an HTTP failure, caches success and posts a bounded query', async () => {
    const payload = overpassPayload();
    const fetchImpl = fetchStub(async (url) => {
      if (url.includes('first')) return mockResponse({}, { ok: false, status: 504 });
      return mockResponse(payload);
    });
    const result = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 50_000,
      endpoints: ['https://first.example/api/interpreter', 'https://second.example/api/interpreter'],
    });
    expect(result.source).toBe('live');
    expect(result.stale).toBe(false);
    expect(result.radiusM).toBe(1000);
    expect(result.center).toEqual({ lat: 3.14, lon: 101.69 });
    expect(result.places.map((place) => place.name)).toEqual(['Kopi Corner', 'Warung Nasi Lemak Ali']);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    const call = fetchImpl.mock.calls[1] as unknown[];
    expect(call[0]).toBe('https://second.example/api/interpreter');
    const init = call[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' });
    const decoded = decodeURIComponent(String(init.body).replace(/^data=/, ''));
    expect(decoded).toBe(buildOverpassQuery(CENTER.lat, CENTER.lon, 1000));
    expect(String(init.body)).toMatch(/^data=/);
    expect(localStorage.getItem(storageKey('places:3.14,101.69,1000'))).not.toBeNull();

    const cached = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 50_000 + PLACES_TTL_MS - 1,
      endpoints: ['https://first.example/api/interpreter', 'https://second.example/api/interpreter'],
    });
    expect(cached.source).toBe('cache');
    expect(cached.stale).toBe(false);
    expect(cached.places).toHaveLength(2);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('tries explicitly injected endpoints and reports the last failure when there is no cache', async () => {
    const fetchImpl = fetchStub(async () => mockResponse({}, { ok: false, status: 503 }));
    const error = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 1,
      endpoints: ['https://a.example/api/interpreter', 'https://b.example/api/interpreter'],
    }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(PlacesUnavailableError);
    expect((error as PlacesUnavailableError).code).toBe('http');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('handles invalid JSON and network exceptions across endpoints with the right error code', async () => {
    const badJson = fetchStub(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('bad json');
      },
    } as unknown as Response));
    const parseError = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl: badJson,
      now: 1,
      endpoints: ['https://a.example/api/interpreter'],
    }).catch((err: unknown) => err);
    expect((parseError as PlacesUnavailableError).code).toBe('parse');

    const network = fetchStub(async () => {
      throw new TypeError('Failed to fetch');
    });
    const networkError = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl: network,
      now: 1,
      endpoints: ['https://a.example/api/interpreter'],
    }).catch((err: unknown) => err);
    expect((networkError as PlacesUnavailableError).code).toBe('network');
    expect((networkError as PlacesUnavailableError).message).toBe('Failed to fetch');
  });

  it('aborts a hung endpoint and reports timeout', async () => {
    const fetchImpl = fetchStub((_url, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const error = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 1,
      timeoutMs: 10,
      endpoints: ['https://a.example/api/interpreter'],
    }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(PlacesUnavailableError);
    expect((error as PlacesUnavailableError).code).toBe('timeout');
  });

  it('never calls the network while offline and returns stale cache when one exists', async () => {
    const fetchImpl = fetchStub(async () => mockResponse(overpassPayload()));
    const offline = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 1,
      isOnline: false,
      endpoints: ['https://a.example/api/interpreter'],
    }).catch((err: unknown) => err);
    expect((offline as PlacesUnavailableError).code).toBe('offline');
    expect(fetchImpl).not.toHaveBeenCalled();

    await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 10_000,
      endpoints: ['https://a.example/api/interpreter'],
    });
    // A cache entry past its TTL is served offline as stale; a fresh one (checked above) is not stale.
    const stale = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 10_000 + PLACES_TTL_MS + 1,
      isOnline: false,
      endpoints: ['https://a.example/api/interpreter'],
    });
    expect(stale).toMatchObject({ source: 'cache', stale: true });
    expect(stale.places).toHaveLength(2);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('falls back to stale cache when every endpoint fails later, and ignores corrupted cache', async () => {
    const okFetch = fetchStub(async () => mockResponse(overpassPayload()));
    await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 3000, {
      fetchImpl: okFetch,
      now: 1_000,
      endpoints: ['https://a.example/api/interpreter'],
    });
    const failing = fetchStub(async () => mockResponse({}, { ok: false, status: 502 }));
    const stale = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 3000, {
      fetchImpl: failing,
      now: 1_000 + PLACES_TTL_MS + 1,
      endpoints: ['https://a.example/api/interpreter'],
    });
    expect(stale).toMatchObject({ source: 'cache', stale: true, radiusM: 3000 });
    expect(stale.places).toHaveLength(2);

    localStorage.setItem(storageKey('places:3.14,101.69,500'), JSON.stringify({ nope: true }));
    const fresh = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 500, {
      fetchImpl: fetchStub(async () => mockResponse({ elements: [] })),
      now: 2,
      endpoints: ['https://a.example/api/interpreter'],
    });
    expect(fresh.source).toBe('live');
    expect(fresh.places).toEqual([]);
  });

  it('force bypasses a fresh cache and staleness is exposed to callers', async () => {
    const fetchImpl = fetchStub(async () => mockResponse(overpassPayload()));
    await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, { fetchImpl, now: 100, endpoints: ['https://a.example/api/interpreter'] });
    const forced = await fetchNearbyPlaces(CENTER.lat, CENTER.lon, 1000, {
      fetchImpl,
      now: 200,
      force: true,
      endpoints: ['https://a.example/api/interpreter'],
    });
    expect(forced.source).toBe('live');
    expect(forced.stale).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('uses safe default constants', () => {
    expect(PLACES_TIMEOUT_MS).toBe(12_000);
    expect(PLACES_TTL_MS).toBe(10 * 60 * 1000);
  });
});
