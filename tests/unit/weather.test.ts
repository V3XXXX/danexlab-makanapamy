import { describe, expect, it, vi } from 'vitest';
import {
  buildWeatherUrl,
  classifyWeather,
  fetchWeatherAt,
  fetchWeatherForCity,
  findCity,
  geolocationErrorCode,
  manualWeather,
  OPEN_METEO_URL,
  requestGeolocation,
  roundCoord,
  WEATHER_TIMEOUT_MS,
  WEATHER_TTL_MS,
  weatherCacheKey,
  WeatherUnavailableError,
} from '@/lib/weather';
import { STORAGE_KEYS, storageKey } from '@/lib/storage';
import { mockResponse, openMeteoPayload } from '../helpers';

function fetchStub(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  return vi.fn(impl) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe('weather classification', () => {
  it('maps WMO rain codes and cool temperatures to the three recommendation kinds', () => {
    expect(classifyWeather(63, 30)).toBe('hujan');
    expect(classifyWeather(51, 31)).toBe('hujan');
    expect(classifyWeather(67, 31)).toBe('hujan');
    expect(classifyWeather(80, 31)).toBe('hujan');
    expect(classifyWeather(82, 31)).toBe('hujan');
    expect(classifyWeather(95, 31)).toBe('hujan');
    expect(classifyWeather(99, 31)).toBe('hujan');
    expect(classifyWeather(0, 33)).toBe('panas');
    expect(classifyWeather(2, 24)).toBe('panas');
    expect(classifyWeather(3, 23)).toBe('sejuk');
    expect(classifyWeather(45, 12)).toBe('sejuk');
  });

  it('rounds coordinates to two decimals for privacy and stable cache keys', () => {
    expect(roundCoord(3.139123)).toBe(3.14);
    expect(roundCoord(101.6869)).toBe(101.69);
    expect(roundCoord(-0.004)).toBe(-0);
    expect(weatherCacheKey(3.139123, 101.6869)).toBe('weather:3.14,101.69');
  });

  it('builds a keyless Open-Meteo URL with rounded coordinates and no secrets', () => {
    const url = new URL(buildWeatherUrl(3.139123, 101.6869));
    expect(`${url.origin}${url.pathname}`).toBe(OPEN_METEO_URL);
    expect(url.searchParams.get('latitude')).toBe('3.14');
    expect(url.searchParams.get('longitude')).toBe('101.69');
    expect(url.searchParams.get('timezone')).toBe('Asia/Kuala_Lumpur');
    expect(url.searchParams.get('current')).toContain('weather_code');
    expect(url.toString()).not.toMatch(/api[_-]?key|appid|token|secret/i);
  });

  it('exposes safe timeout and TTL constants', () => {
    expect(WEATHER_TIMEOUT_MS).toBe(6000);
    expect(WEATHER_TTL_MS).toBe(20 * 60 * 1000);
  });
});

describe('fetchWeatherAt', () => {
  it('fetches live weather once, rounds values, and then serves the cached snapshot', async () => {
    const fetchImpl = fetchStub(async () => mockResponse(openMeteoPayload({ temperature: 26.6, humidity: 87.4 })));
    const first = await fetchWeatherAt(3.139123, 101.6869, 'kuala-lumpur', { fetchImpl, now: 10_000 });
    expect(first).toMatchObject({
      kind: 'hujan',
      temperature: 27,
      apparent: 28,
      humidity: 87,
      code: 63,
      fetchedAt: 10_000,
      placeId: 'kuala-lumpur',
      source: 'live',
    });
    expect(JSON.parse(localStorage.getItem(storageKey('weather:3.14,101.69')) ?? 'null')).toMatchObject({ kind: 'hujan', source: 'live' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const requestedUrl = new URL(String((fetchImpl.mock.calls[0] as unknown[])[0]));
    expect(requestedUrl.searchParams.get('latitude')).toBe('3.14');

    const second = await fetchWeatherAt(3.139123, 101.6869, 'kuala-lumpur', { fetchImpl, now: 10_000 + 60_000 });
    expect(second.source).toBe('cache');
    expect(second.kind).toBe('hujan');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('refetches when forced or once the TTL has expired', async () => {
    const payload = openMeteoPayload({ temperature: 34, code: 0 });
    const fetchImpl = fetchStub(async () => mockResponse(payload));
    await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', { fetchImpl, now: 1_000 });
    await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', { fetchImpl, now: 2_000, force: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const fresh = await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', { fetchImpl, now: 2_000 + WEATHER_TTL_MS });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fresh.kind).toBe('panas');
    expect(fresh.temperature).toBe(34);
  });

  it('tolerates a missing apparent temperature and humidity', async () => {
    const fetchImpl = fetchStub(async () => mockResponse({ current: { temperature_2m: 22, weather_code: 3 } }));
    const snap = await fetchWeatherAt(1, 1, 'test', { fetchImpl, now: 5 });
    expect(snap.apparent).toBe(22);
    expect(snap.humidity).toBe(0);
    expect(snap.kind).toBe('sejuk');
  });

  it('reports distinct error codes for HTTP, parse and network failures', async () => {
    const http = await fetchWeatherAt(3, 101, 'x', {
      fetchImpl: fetchStub(async () => mockResponse({}, { ok: false, status: 503 })),
      now: 1,
    }).catch((error: unknown) => error);
    expect(http).toBeInstanceOf(WeatherUnavailableError);
    expect((http as WeatherUnavailableError).code).toBe('http');

    const parse = await fetchWeatherAt(3, 101, 'x', {
      fetchImpl: fetchStub(async () => {
        return {
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError('Unexpected token');
          },
        } as unknown as Response;
      }),
      now: 1,
    }).catch((error: unknown) => error);
    expect((parse as WeatherUnavailableError).code).toBe('parse');

    const incomplete = await fetchWeatherAt(3, 101, 'x', {
      fetchImpl: fetchStub(async () => mockResponse({ current: { temperature_2m: 30 } })),
      now: 1,
    }).catch((error: unknown) => error);
    expect((incomplete as WeatherUnavailableError).code).toBe('parse');

    const network = await fetchWeatherAt(3, 101, 'x', {
      fetchImpl: fetchStub(async () => {
        throw new TypeError('Failed to fetch');
      }),
      now: 1,
    }).catch((error: unknown) => error);
    expect((network as WeatherUnavailableError).code).toBe('network');
  });

  it('aborts a hung request and reports a timeout', async () => {
    const fetchImpl = fetchStub((_url, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const error = await fetchWeatherAt(3, 101, 'x', { fetchImpl, timeoutMs: 10 }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(WeatherUnavailableError);
    expect((error as WeatherUnavailableError).code).toBe('timeout');
  });

  it('falls back to a stale cached reading when the network fails later', async () => {
    const okFetch = fetchStub(async () => mockResponse(openMeteoPayload({ temperature: 28, code: 61 })));
    const live = await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', { fetchImpl: okFetch, now: 5_000 });
    expect(live.source).toBe('live');

    const failing = fetchStub(async () => {
      throw new TypeError('offline');
    });
    const stale = await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', {
      fetchImpl: failing,
      now: 5_000 + WEATHER_TTL_MS + 1,
    });
    expect(stale).toMatchObject({ kind: 'hujan', temperature: 28, source: 'cache', stale: true });
    const httpStale = await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', {
      fetchImpl: fetchStub(async () => mockResponse({}, { ok: false, status: 500 })),
      now: 9_999_999,
    });
    expect(httpStale.stale).toBe(true);
  });

  it('ignores corrupted cache entries and validates shape', async () => {
    localStorage.setItem(storageKey('weather:3.14,101.69'), '{not-json');
    const fetchImpl = fetchStub(async () => mockResponse(openMeteoPayload({ temperature: 31, code: 1 })));
    const snap = await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', { fetchImpl, now: 100 });
    expect(snap.kind).toBe('panas');
    localStorage.setItem(storageKey('weather:3.14,101.69'), JSON.stringify({ kind: 'salji', temperature: 'hot' }));
    const again = await fetchWeatherAt(3.14, 101.69, 'kuala-lumpur', { fetchImpl, now: 200 });
    expect(again.source).toBe('live');
  });
});

describe('weather helpers', () => {
  it('resolves preset cities safely with a fallback', () => {
    expect(findCity('penang').id).toBe('penang');
    expect(findCity('unknown-place').id).toBe('kuala-lumpur');
  });

  it('fetches weather for a preset city', async () => {
    const fetchImpl = fetchStub(async () => mockResponse(openMeteoPayload({ temperature: 32, code: 0 })));
    const snap = await fetchWeatherForCity('johor-bahru', { fetchImpl, now: 123 });
    expect(snap.placeId).toBe('johor-bahru');
    expect(snap.kind).toBe('panas');
    const url = new URL(String((fetchImpl.mock.calls[0] as unknown[])[0]));
    expect(url.searchParams.get('latitude')).toBe('1.49');
    expect(url.searchParams.get('longitude')).toBe('103.74');
  });

  it('creates manual snapshots without touching the network', () => {
    const rain = manualWeather('hujan', 42);
    expect(rain).toMatchObject({ kind: 'hujan', source: 'manual', placeId: 'manual', fetchedAt: 42, code: 63 });
    expect(manualWeather('panas').temperature).toBe(33);
    expect(manualWeather('sejuk').temperature).toBe(22);
    expect(manualWeather('panas').source).toBe('manual');
  });

  it('does not request geolocation implicitly and maps error codes defensively', () => {
    expect(typeof requestGeolocation).toBe('function');
    expect(geolocationErrorCode({ code: 1 })).toBe(1);
    expect(geolocationErrorCode({ code: 3 })).toBe(3);
    expect(geolocationErrorCode(new Error('nope'))).toBe(2);
    expect(geolocationErrorCode(null)).toBe(2);
  });

  it('rejects geolocation when the API is unavailable', async () => {
    vi.stubGlobal('navigator', {});
    await expect(requestGeolocation(20)).rejects.toMatchObject({ code: 2 });
  });

  it('exposes the last city storage key', () => {
    expect(STORAGE_KEYS.weatherLastCity).toBe('weather.lastCity');
  });
});
