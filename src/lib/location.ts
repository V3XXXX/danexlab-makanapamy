import type { StateKey } from '@/types';
import { readJson, writeJson } from './storage';
import { STORAGE_KEYS } from './storage';
import { haversineMeters } from './places';
import { geolocationErrorCode, requestGeolocation, roundCoord } from './weather';
import { MANUAL_LOCATIONS, findManualLocation, type ManualLocation } from '@/data/locations';

export type LocationSource = 'gps' | 'manual';

/** Precise coordinates held transiently in React state for distance calculations only. */
export interface PreciseCoords {
  lat: number;
  lon: number;
}

/**
 * Stored location. Coordinates are rounded to 2 decimal places (~1.1 km) and only kept to make
 * nearby searches work — precise GPS fixes are never persisted.
 */
export interface SavedLocation {
  source: LocationSource;
  label: string;
  lat: number;
  lon: number;
  state?: StateKey;
  locationId?: string;
  /** Accuracy in metres reported by the browser for GPS source (display only). */
  accuracyM?: number;
  savedAt: number;
}

export type LocationErrorCode = 'denied' | 'timeout' | 'unavailable' | 'unsupported' | 'inaccurate';

export class LocationUnavailableError extends Error {
  constructor(message: string, readonly code: LocationErrorCode) {
    super(message);
    this.name = 'LocationUnavailableError';
  }
}

export const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
export const GEOCODE_TIMEOUT_MS = 6000;
export const GEOCODE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Reject clearly unreliable fixes so we do not label the wrong city. */
export const MAX_ACCURACY_M = 5000;

export interface ReverseGeocodeResult {
  label: string;
  state?: StateKey;
  cached: boolean;
}

const STATE_NAME_TO_KEY: Record<string, StateKey> = {
  'kuala lumpur': 'kuala_lumpur',
  'wilayah persekutuan kuala lumpur': 'kuala_lumpur',
  'w.p. kuala lumpur': 'kuala_lumpur',
  'labuan': 'labuan',
  'wilayah persekutuan labuan': 'labuan',
  'putrajaya': 'putrajaya',
  'wilayah persekutuan putrajaya': 'putrajaya',
  'johor': 'johor',
  'kedah': 'kedah',
  'kelantan': 'kelantan',
  'melaka': 'melaka',
  'malacca': 'melaka',
  'negeri sembilan': 'negeri_sembilan',
  'pahang': 'pahang',
  'perak': 'perak',
  'perlis': 'perlis',
  'pulau pinang': 'pulau_pinang',
  'penang': 'pulau_pinang',
  'sabah': 'sabah',
  'sarawak': 'sarawak',
  'selangor': 'selangor',
  'terengganu': 'terengganu',
};

export function stateKeyFromName(name: unknown): StateKey | undefined {
  if (typeof name !== 'string') return undefined;
  return STATE_NAME_TO_KEY[name.trim().toLowerCase()];
}

export function manualToSaved(location: ManualLocation, now = Date.now()): SavedLocation {
  return {
    source: 'manual',
    label: location.name,
    lat: location.lat,
    lon: location.lon,
    state: location.state,
    locationId: location.id,
    savedAt: now,
  };
}

export function nearestManualLocation(lat: number, lon: number): { location: ManualLocation; distanceM: number } {
  let best = MANUAL_LOCATIONS[0]!;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const location of MANUAL_LOCATIONS) {
    const distance = haversineMeters(lat, lon, location.lat, location.lon);
    if (distance < bestDistance) {
      best = location;
      bestDistance = distance;
    }
  }
  return { location: best, distanceM: Math.round(bestDistance) };
}

/**
 * GPS fix: `lat`/`lon` are rounded for storage and API requests. `precise` is kept only in
 * memory for nearby distance calculations and is never written to LocalStorage or sent anywhere.
 */
export interface CoarseGpsFix {
  lat: number;
  lon: number;
  accuracyM: number;
  precise: { lat: number; lon: number };
}

/**
 * Requests browser geolocation. MUST only be called from a direct user action (never on mount).
 * Throws LocationUnavailableError with a friendly code for denied/timeout/unavailable/inaccurate.
 */
export async function locateCoarsely(timeoutMs = 10000): Promise<CoarseGpsFix> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new LocationUnavailableError('Geolocation is not supported', 'unsupported');
  }
  let position: GeolocationPosition;
  try {
    position = await requestGeolocation(timeoutMs);
  } catch (err) {
    const code = geolocationErrorCode(err);
    throw new LocationUnavailableError(
      code === 1 ? 'Location permission denied' : code === 3 ? 'Location request timed out' : 'Location unavailable',
      code === 1 ? 'denied' : code === 3 ? 'timeout' : 'unavailable',
    );
  }
  const accuracyM = Math.round(position.coords.accuracy);
  if (Number.isFinite(accuracyM) && accuracyM > MAX_ACCURACY_M) {
    throw new LocationUnavailableError('Location fix is too inaccurate', 'inaccurate');
  }
  return {
    lat: roundCoord(position.coords.latitude),
    lon: roundCoord(position.coords.longitude),
    accuracyM,
    precise: { lat: position.coords.latitude, lon: position.coords.longitude },
  };
}

function geocodeCacheKey(lat: number, lon: number): string {
  return `${roundCoord(lat).toFixed(2)},${roundCoord(lon).toFixed(2)}`;
}

function isValidGpsLocation(value: unknown): value is SavedLocation {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<SavedLocation>;
  return (
    (v.source === 'gps' || v.source === 'manual')
    && typeof v.label === 'string'
    && v.label.length > 0
    && typeof v.lat === 'number'
    && Number.isFinite(v.lat)
    && typeof v.lon === 'number'
    && Number.isFinite(v.lon)
    && Math.abs(v.lat) <= 90
    && Math.abs(v.lon) <= 180
  );
}

export function readSavedLocation(): SavedLocation | null {
  const raw = readJson<unknown>(STORAGE_KEYS.location, null);
  if (!isValidGpsLocation(raw)) return null;
  // Defensively re-round legacy/unexpected precision before use.
  return { ...raw, lat: roundCoord(raw.lat), lon: roundCoord(raw.lon) };
}

export function writeSavedLocation(location: SavedLocation | null): void {
  if (!location) {
    writeJson(STORAGE_KEYS.location, null);
    return;
  }
  writeJson(STORAGE_KEYS.location, { ...location, lat: roundCoord(location.lat), lon: roundCoord(location.lon) });
}

interface CachedGeocode {
  fetchedAt: number;
  label: string;
  state?: StateKey;
}

interface NominatimAddress {
  suburb?: unknown;
  village?: unknown;
  town?: unknown;
  city?: unknown;
  district?: unknown;
  state?: unknown;
  'state_district'?: unknown;
}

interface NominatimResponse {
  display_name?: unknown;
  address?: NominatimAddress;
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

/** Pure parser for a Nominatim reverse response, producing a short human-readable area label. */
export function parseReverseGeocode(payload: unknown): { label: string; state?: StateKey } | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as NominatimResponse;
  const address = data.address && typeof data.address === 'object' ? data.address : {};
  const locality = firstText(address.suburb, address.village, address.town, address.city, address.district);
  const stateName = firstText(address.state);
  const state = stateKeyFromName(stateName);
  if (locality && stateName) return { label: `${locality}, ${stateName}`, ...(state ? { state } : {}) };
  if (locality) return { label: locality, ...(state ? { state } : {}) };
  const display = firstText(data.display_name);
  if (display) {
    const parts = display.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const label = parts.slice(0, 2).join(', ');
      const foundState = parts.map(stateKeyFromName).find(Boolean);
      return { label, ...(foundState ? { state: foundState } : {}) };
    }
    return { label: parts[0] ?? display };
  }
  return null;
}

export interface ReverseGeocodeOptions {
  fetchImpl?: typeof fetch;
  now?: number;
  timeoutMs?: number;
  force?: boolean;
}

/**
 * Reverse geocodes a coarse coordinate pair via public Nominatim.
 * Policy notes: called only after an explicit locate action, never for autocomplete/type-ahead,
 * results cached locally for 30 days, one request per rounded coordinate, identifiable Referer
 * and Accept-Language, and no bulk requests. Failures return null so the UI falls back gracefully.
 */
export async function reverseGeocode(
  lat: number,
  lon: number,
  options: ReverseGeocodeOptions = {},
): Promise<ReverseGeocodeResult | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now();
  const timeoutMs = options.timeoutMs ?? GEOCODE_TIMEOUT_MS;
  const key = geocodeCacheKey(lat, lon);
  const cache = readJson<Record<string, CachedGeocode>>(STORAGE_KEYS.reverseGeocode, {});
  const hit = cache && typeof cache === 'object' ? cache[key] : undefined;
  if (!options.force && hit && typeof hit.fetchedAt === 'number' && now - hit.fetchedAt < GEOCODE_CACHE_TTL_MS) {
    return { label: hit.label, ...(hit.state ? { state: hit.state } : {}), cached: true };
  }

  const r = roundCoord(lat).toFixed(2);
  const o = roundCoord(lon).toFixed(2);
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: r,
    lon: o,
    zoom: '14',
    addressdetails: '1',
    'accept-language': 'ms,en',
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${NOMINATIM_REVERSE_URL}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      return null;
    }
    const parsed = parseReverseGeocode(payload);
    if (!parsed) return null;
    const nextCache = { ...(cache && typeof cache === 'object' ? cache : {}) };
    // Keep the cache small: store at most 20 recent rounded coordinates.
    const entries = Object.entries(nextCache)
      .filter(([, value]) => value && typeof value.fetchedAt === 'number')
      .sort(([, a], [, b]) => b.fetchedAt - a.fetchedAt)
      .slice(0, 19);
    const trimmed = Object.fromEntries(entries);
    trimmed[key] = { fetchedAt: now, label: parsed.label, ...(parsed.state ? { state: parsed.state } : {}) };
    writeJson(STORAGE_KEYS.reverseGeocode, trimmed);
    return { ...parsed, cached: false };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function locationErrorCopyKey(code: LocationErrorCode): 'ob.geoDenied' | 'ob.geoTimeout' | 'ob.geoUnavailable' | 'ob.geoUnsupported' | 'ob.geoInaccurate' {
  switch (code) {
    case 'denied':
      return 'ob.geoDenied';
    case 'timeout':
      return 'ob.geoTimeout';
    case 'inaccurate':
      return 'ob.geoInaccurate';
    case 'unsupported':
      return 'ob.geoUnsupported';
    default:
      return 'ob.geoUnavailable';
  }
}

export function manualLocationLabel(location: ManualLocation): string {
  return location.name;
}

export { MANUAL_LOCATIONS, findManualLocation };
