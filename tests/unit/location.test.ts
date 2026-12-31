import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GEOCODE_CACHE_TTL_MS,
  LocationUnavailableError,
  MAX_ACCURACY_M,
  NOMINATIM_REVERSE_URL,
  locateCoarsely,
  manualToSaved,
  nearestManualLocation,
  parseReverseGeocode,
  readSavedLocation,
  reverseGeocode,
  stateKeyFromName,
  writeSavedLocation,
} from '@/lib/location';
import { findManualLocation } from '@/data/locations';
import { mockResponse } from '../helpers';

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation');
});

function stubGeo(impl: (success: PositionCallback, error?: PositionErrorCallback | null) => void) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: vi.fn(impl) },
  });
}

describe('manual locations and saved location', () => {
  it('maps Malaysian state names to state keys', () => {
    expect(stateKeyFromName('Selangor')).toBe('selangor');
    expect(stateKeyFromName('Wilayah Persekutuan Kuala Lumpur')).toBe('kuala_lumpur');
    expect(stateKeyFromName('Pulau Pinang')).toBe('pulau_pinang');
    expect(stateKeyFromName('Penang')).toBe('pulau_pinang');
    expect(stateKeyFromName('Atlantis')).toBeUndefined();
    expect(stateKeyFromName(undefined)).toBeUndefined();
  });

  it('finds the nearest local town without calling any network service', () => {
    const kl = nearestManualLocation(3.139, 101.6869);
    expect(kl.location.id).toBe('kuala-lumpur');
    expect(kl.distanceM).toBeLessThan(100);
    const georgeTown = nearestManualLocation(5.4141, 100.3288);
    expect(georgeTown.location.state).toBe('pulau_pinang');
  });

  it('persists coarse coordinates (2 d.p.) and rejects malformed stored locations', () => {
    const town = findManualLocation('kuala-lumpur');
    expect(town).toBeDefined();
    const saved = manualToSaved(town!, 123);
    expect(saved).toMatchObject({ source: 'manual', label: 'Kuala Lumpur', lat: 3.139, lon: 101.6869, state: 'kuala_lumpur', locationId: 'kuala-lumpur', savedAt: 123 });
    writeSavedLocation({ ...saved, lat: 3.139612, lon: 101.686912 });
    const read = readSavedLocation();
    expect(read?.lat).toBe(3.14);
    expect(read?.lon).toBe(101.69);

    localStorage.setItem('danex.makanapamy.v1.location.v2', JSON.stringify({ source: 'gps', label: '', lat: 999, lon: 0 }));
    expect(readSavedLocation()).toBeNull();
    writeSavedLocation(null);
    expect(readSavedLocation()).toBeNull();
  });
});

describe('browser geolocation helper', () => {
  it('requests coarse rounded coordinates and rejects inaccurate fixes', async () => {
    stubGeo((success) => success({ coords: { latitude: 3.139612, longitude: 101.686912, accuracy: 25 } } as GeolocationPosition));
    await expect(locateCoarsely()).resolves.toEqual({
      lat: 3.14,
      lon: 101.69,
      accuracyM: 25,
      precise: { lat: 3.139612, lon: 101.686912 },
    });

    stubGeo((success) => success({ coords: { latitude: 3.139612, longitude: 101.686912, accuracy: MAX_ACCURACY_M + 1 } } as GeolocationPosition));
    await expect(locateCoarsely()).rejects.toMatchObject({ code: 'inaccurate' });

    stubGeo((_success, error) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError));
    await expect(locateCoarsely()).rejects.toMatchObject({ code: 'denied' });

    stubGeo((_success, error) => error?.({ code: 3, message: 'timeout' } as GeolocationPositionError));
    await expect(locateCoarsely()).rejects.toMatchObject({ code: 'timeout' });

    stubGeo((_success, error) => error?.({ code: 2, message: 'unavailable' } as GeolocationPositionError));
    await expect(locateCoarsely()).rejects.toMatchObject({ code: 'unavailable' });

    Reflect.deleteProperty(navigator, 'geolocation');
    const unsupported = await locateCoarsely().catch((err: unknown) => err);
    expect(unsupported).toBeInstanceOf(LocationUnavailableError);
    expect((unsupported as LocationUnavailableError).code).toBe('unsupported');
  });
});

describe('Nominatim reverse geocoding (coarse, cached, explicit)', () => {
  it('parses short area labels and state keys from reverse geocode payloads', () => {
    expect(parseReverseGeocode({ address: { suburb: 'Bukit Bintang', state: 'Wilayah Persekutuan Kuala Lumpur' } })).toEqual({
      label: 'Bukit Bintang, Wilayah Persekutuan Kuala Lumpur',
      state: 'kuala_lumpur',
    });
    expect(parseReverseGeocode({ address: { city: 'George Town', state: 'Pulau Pinang' } })).toEqual({
      label: 'George Town, Pulau Pinang',
      state: 'pulau_pinang',
    });
    expect(parseReverseGeocode({ display_name: 'Kajang, Hulu Langat, Selangor, Malaysia' })).toEqual({
      label: 'Kajang, Hulu Langat',
      state: 'selangor',
    });
    expect(parseReverseGeocode({ display_name: 'Somewhere' })).toEqual({ label: 'Somewhere' });
    expect(parseReverseGeocode(null)).toBeNull();
    expect(parseReverseGeocode({})).toBeNull();
  });

  it('uses rounded coordinates, caches the result for 30 days and falls back to null on failure', async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => mockResponse({ address: { suburb: 'Bukit Bintang', state: 'Kuala Lumpur' } }));
    const first = await reverseGeocode(3.139612, 101.686912, { fetchImpl: fetchImpl as unknown as typeof fetch, now: 1_000 });
    expect(first).toMatchObject({ label: 'Bukit Bintang, Kuala Lumpur', state: 'kuala_lumpur', cached: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const url = String(fetchImpl.mock.calls[0]?.[0]);
    expect(url.startsWith(`${NOMINATIM_REVERSE_URL}?`)).toBe(true);
    expect(url).toContain('lat=3.14');
    expect(url).toContain('lon=101.69');
    expect(url).not.toContain('3.139612');
    expect(url).toContain('format=jsonv2');

    // Cached hit within TTL makes no network request.
    const cached = await reverseGeocode(3.14, 101.69, { fetchImpl: fetchImpl as unknown as typeof fetch, now: 1_000 + GEOCODE_CACHE_TTL_MS - 1 });
    expect(cached).toMatchObject({ label: 'Bukit Bintang, Kuala Lumpur', cached: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    // Expired cache refetches; force bypasses fresh cache.
    await reverseGeocode(3.14, 101.69, { fetchImpl: fetchImpl as unknown as typeof fetch, now: 1_000 + GEOCODE_CACHE_TTL_MS + 1 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await reverseGeocode(3.14, 101.69, { fetchImpl: fetchImpl as unknown as typeof fetch, now: 2_000, force: true });
    expect(fetchImpl).toHaveBeenCalledTimes(3);

    const failing = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => mockResponse({}, { ok: false, status: 503 }));
    await expect(reverseGeocode(1.49, 103.74, { fetchImpl: failing as unknown as typeof fetch, now: 1 })).resolves.toBeNull();
    const throwing = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
      throw new TypeError('offline');
    });
    await expect(reverseGeocode(1.49, 103.74, { fetchImpl: throwing as unknown as typeof fetch, now: 1 })).resolves.toBeNull();
  });
});
