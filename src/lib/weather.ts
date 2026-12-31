import type { WeatherKind } from '@/types';
import { readJson, writeJson } from './storage';
import { CITY_PRESETS, type CityPreset } from '@/data/places-presets';

export const WEATHER_TTL_MS = 20 * 60 * 1000;
export const WEATHER_TIMEOUT_MS = 6000;
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

export interface WeatherSnapshot {
  kind: WeatherKind;
  temperature: number;
  apparent: number;
  humidity: number;
  code: number;
  fetchedAt: number;
  placeId: string;
  source: 'live' | 'cache' | 'manual';
  stale?: boolean;
}

export class WeatherUnavailableError extends Error {
  constructor(message: string, readonly code: 'timeout' | 'http' | 'parse' | 'network') {
    super(message);
    this.name = 'WeatherUnavailableError';
  }
}

/** Climate guidance from WMO weather codes + temperature. Not meteorological advice. */
export function classifyWeather(code: number, temperature: number): WeatherKind {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) return 'hujan';
  if (temperature <= 23) return 'sejuk';
  return 'panas';
}

export function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

export function weatherCacheKey(lat: number, lon: number): string {
  return `weather:${roundCoord(lat).toFixed(2)},${roundCoord(lon).toFixed(2)}`;
}

export function buildWeatherUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: roundCoord(lat).toFixed(2),
    longitude: roundCoord(lon).toFixed(2),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    timezone: 'Asia/Kuala_Lumpur',
  });
  return `${OPEN_METEO_URL}?${params.toString()}`;
}

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
  };
}

function isCachedWeather(value: unknown): value is WeatherSnapshot {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<WeatherSnapshot>;
  return (
    (v.kind === 'hujan' || v.kind === 'panas' || v.kind === 'sejuk') &&
    typeof v.temperature === 'number' &&
    typeof v.apparent === 'number' &&
    typeof v.fetchedAt === 'number'
  );
}

export interface WeatherFetchOptions {
  fetchImpl?: typeof fetch;
  now?: number;
  force?: boolean;
  timeoutMs?: number;
}

/**
 * Fetches current weather from Open-Meteo with rounding, TTL cache and timeout.
 * If the network fails but a cached reading exists, returns it flagged source: 'cache', stale: true.
 */
export async function fetchWeatherAt(
  lat: number,
  lon: number,
  placeId: string,
  options: WeatherFetchOptions = {},
): Promise<WeatherSnapshot> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now();
  const timeoutMs = options.timeoutMs ?? WEATHER_TIMEOUT_MS;
  const key = weatherCacheKey(lat, lon);
  const cached = readJson<unknown>(key, null);

  if (!options.force && isCachedWeather(cached) && now - cached.fetchedAt < WEATHER_TTL_MS) {
    return { ...cached, source: 'cache' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(buildWeatherUrl(lat, lon), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new WeatherUnavailableError(`Open-Meteo HTTP ${res.status}`, 'http');
    let data: OpenMeteoResponse;
    try {
      data = (await res.json()) as OpenMeteoResponse;
    } catch {
      throw new WeatherUnavailableError('Invalid Open-Meteo response', 'parse');
    }
    const cur = data.current;
    if (!cur || typeof cur.temperature_2m !== 'number' || typeof cur.weather_code !== 'number') {
      throw new WeatherUnavailableError('Incomplete Open-Meteo response', 'parse');
    }
    const apparent = typeof cur.apparent_temperature === 'number' ? cur.apparent_temperature : cur.temperature_2m;
    const snapshot: WeatherSnapshot = {
      kind: classifyWeather(cur.weather_code, cur.temperature_2m),
      temperature: Math.round(cur.temperature_2m),
      apparent: Math.round(apparent),
      humidity: typeof cur.relative_humidity_2m === 'number' ? Math.round(cur.relative_humidity_2m) : 0,
      code: cur.weather_code,
      fetchedAt: now,
      placeId,
      source: 'live',
    };
    writeJson(key, snapshot);
    return snapshot;
  } catch (err) {
    if (isCachedWeather(cached)) return { ...cached, source: 'cache', stale: true };
    if (err instanceof WeatherUnavailableError) throw err;
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    throw new WeatherUnavailableError(aborted ? 'Open-Meteo timed out' : 'Open-Meteo request failed', aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

export function findCity(cityId: string): CityPreset {
  return CITY_PRESETS.find((city) => city.id === cityId) ?? CITY_PRESETS[0]!;
}

export async function fetchWeatherForCity(cityId: string, options: WeatherFetchOptions = {}): Promise<WeatherSnapshot> {
  const city = findCity(cityId);
  return fetchWeatherAt(city.lat, city.lon, city.id, options);
}

export function manualWeather(kind: WeatherKind, now = Date.now()): WeatherSnapshot {
  return {
    kind,
    temperature: kind === 'panas' ? 33 : kind === 'hujan' ? 26 : 22,
    apparent: kind === 'panas' ? 35 : kind === 'hujan' ? 27 : 22,
    humidity: kind === 'hujan' ? 90 : kind === 'sejuk' ? 70 : 65,
    code: kind === 'hujan' ? 63 : kind === 'sejuk' ? 3 : 1,
    fetchedAt: now,
    placeId: 'manual',
    source: 'manual',
  };
}

/** Thin geolocation wrapper: call only from an explicit user action. */
export function requestGeolocation(timeoutMs = 10000): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(Object.assign(new Error('Geolocation unavailable'), { code: 2 }));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: timeoutMs,
      maximumAge: 5 * 60 * 1000,
    });
  });
}

export function geolocationErrorCode(err: unknown): 1 | 2 | 3 {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: number }).code;
    if (code === 1 || code === 2 || code === 3) return code;
  }
  return 2;
}
