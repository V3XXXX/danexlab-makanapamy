import type { EstablishmentDietaryStatus } from '@/types';
import { readJson, writeJson } from './storage';
import { roundCoord } from './weather';
import { classifyOsmDietary } from './halal';

/**
 * Single primary public Overpass instance. We deliberately do NOT rotate across mirrors to
 * work around rate limits: a single bounded query is sent, failures are surfaced/ cached, and
 * callers may retry manually. `endpoints` remains injectable for deterministic tests.
 */
export const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
export const OVERPASS_ENDPOINTS = [OVERPASS_ENDPOINT] as const;

export const PLACES_TTL_MS = 10 * 60 * 1000;
export const PLACES_TIMEOUT_MS = 12000;
export const PLACE_RADIUS_MIN = 500;
export const PLACE_RADIUS_MAX = 10000;
export const PLACE_RADIUS_OPTIONS = [1000, 3000, 5000, 10000] as const;
export const PLACE_RESULT_LIMIT = 60;

export type PlaceKind =
  | 'restaurant'
  | 'fast_food'
  | 'cafe'
  | 'food_court'
  | 'hawker_stall'
  | 'bakery'
  | 'ice_cream'
  | 'other';

export interface NearbyPlace {
  id: string;
  name: string;
  /** Recognised chain brand, only when actual OSM tags/name support it. */
  brand?: string;
  kind: PlaceKind;
  lat: number;
  lon: number;
  distanceM: number;
  cuisine?: string;
  address?: string;
  openingHours?: string;
  website?: string;
  phone?: string;
  osmUrl: string;
  /** Dietary status from OSM community tags only. Never official certification. */
  dietaryStatus: EstablishmentDietaryStatus;
  /** Raw OSM evidence tags, e.g. diet:halal=yes. */
  dietaryEvidence: string[];
}

export interface PlacesResult {
  places: NearbyPlace[];
  source: 'live' | 'cache';
  fetchedAt: number;
  stale: boolean;
  center: { lat: number; lon: number };
  radiusM: number;
}

export type PlacesErrorCode = 'offline' | 'timeout' | 'http' | 'parse' | 'network';

export class PlacesUnavailableError extends Error {
  constructor(message: string, readonly code: PlacesErrorCode) {
    super(message);
    this.name = 'PlacesUnavailableError';
  }
}

export function clampRadius(radiusM: number): number {
  if (!Number.isFinite(radiusM)) return 3000;
  return Math.min(PLACE_RADIUS_MAX, Math.max(PLACE_RADIUS_MIN, Math.round(radiusM / 500) * 500));
}

/**
 * Bounded Overpass QL query around a rounded point for food establishments:
 * restaurants, fast food, cafes, food courts, hawker stalls, ice cream and bakeries.
 * No worldwide scans, no wildcards beyond the bounded category regex.
 */
export function buildOverpassQuery(lat: number, lon: number, radiusM: number): string {
  const r = clampRadius(radiusM);
  const la = roundCoord(lat);
  const lo = roundCoord(lon);
  return `[out:json][timeout:12];(nwr["amenity"~"^(restaurant|fast_food|cafe|food_court|hawker_stall|ice_cream)$"](around:${r},${la},${lo});nwr["shop"~"^(bakery|pastry|confectionery|ice_cream)$"](around:${r},${la},${lo}););out center ${PLACE_RESULT_LIMIT * 2};`;
}

export function placesCacheKey(lat: number, lon: number, radiusM: number): string {
  return `places:${roundCoord(lat).toFixed(2)},${roundCoord(lon).toFixed(2)},${clampRadius(radiusM)}`;
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Removes control characters, collapses whitespace and caps length. Remote text is never rendered as HTML. */
export function sanitizeText(value: unknown, maxLength = 90): string {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.toString().slice(0, 240);
  } catch {
    return undefined;
  }
}

function toPlaceKind(amenity: unknown, shop: unknown): PlaceKind {
  switch (amenity) {
    case 'restaurant':
    case 'fast_food':
    case 'cafe':
    case 'food_court':
    case 'hawker_stall':
    case 'ice_cream':
      return amenity;
    default:
      break;
  }
  if (shop === 'bakery' || shop === 'pastry' || shop === 'confectionery') return 'bakery';
  if (shop === 'ice_cream') return 'ice_cream';
  return 'other';
}

/**
 * Recognised chain brands. These are search candidates for matching real OSM `brand`/`name`
 * values — NOT evidence that a branch exists nearby or that brand-wide halal rules apply.
 */
export interface BrandDefinition {
  id: string;
  name: string;
  aliases: string[];
}

export const KNOWN_BRANDS: BrandDefinition[] = [
  { id: 'kfc', name: 'KFC', aliases: ['kfc', 'kentucky fried chicken'] },
  { id: 'mcdonalds', name: "McDonald's", aliases: ['mcdonald', "mcdonald's", 'mcdonalds', 'mc donald'] },
  { id: 'burger-king', name: 'Burger King', aliases: ['burger king'] },
  { id: 'pizza-hut', name: 'Pizza Hut', aliases: ['pizza hut'] },
  { id: 'dominos', name: "Domino's", aliases: ["domino's", 'dominos', 'domino’s pizza'] },
  { id: 'subway', name: 'Subway', aliases: ['subway'] },
  { id: 'marrybrown', name: 'Marrybrown', aliases: ['marrybrown', 'marry brown'] },
  { id: 'texas-chicken', name: 'Texas Chicken', aliases: ['texas chicken'] },
  { id: 'a-and-w', name: 'A&W', aliases: ['a&w', 'a & w'] },
  { id: 'jollibee', name: 'Jollibee', aliases: ['jollibee'] },
  { id: 'starbucks', name: 'Starbucks', aliases: ['starbucks'] },
  { id: 'secret-recipe', name: 'Secret Recipe', aliases: ['secret recipe'] },
  { id: 'zus-coffee', name: 'ZUS Coffee', aliases: ['zus coffee', 'zus'] },
  { id: 'kenny-rogers', name: 'Kenny Rogers Roasters', aliases: ['kenny rogers'] },
  { id: 'nandos', name: "Nando's", aliases: ["nando's", 'nandos'] },
  { id: 'pizza-marzano', name: 'Pizza Marzano', aliases: ['pizza marzano', 'pizza express'] },
  { id: 'tealive', name: 'Tealive', aliases: ['tealive'] },
  { id: 'mixue', name: 'Mixue', aliases: ['mixue'] },
  { id: 'sushiro', name: 'Sushiro', aliases: ['sushiro'] },
  { id: 'sukiya', name: 'Sukiya', aliases: ['sukiya'] },
];

function normaliseBrandText(value: string): string {
  return value.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
}

/** Detects a chain brand from actual OSM tags. Returns undefined when no source data supports it. */
export function detectBrand(tags: Record<string, unknown>): string | undefined {
  const candidates = [tags.brand, tags['brand:en'], tags.name, tags.operator]
    .map((value) => sanitizeText(value, 90))
    .filter(Boolean)
    .map(normaliseBrandText);
  for (const candidate of candidates) {
    // Word-boundary-ish containment: prevents "KFC" matching unrelated substrings.
    for (const brand of KNOWN_BRANDS) {
      for (const alias of brand.aliases) {
        const a = normaliseBrandText(alias);
        const escaped = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(candidate)) return brand.name;
      }
    }
  }
  return undefined;
}

interface OverpassElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, unknown>;
}

/** Pure parser for Overpass JSON. Keeps only named food places, computes distance, dedupes and sorts nearest first. */
export function parseOverpassElements(payload: unknown, centerLat: number, centerLon: number, radiusM: number): NearbyPlace[] {
  if (!payload || typeof payload !== 'object') throw new PlacesUnavailableError('Invalid Overpass payload', 'parse');
  const elements = (payload as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) throw new PlacesUnavailableError('Overpass payload missing elements', 'parse');

  const places: NearbyPlace[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  for (const raw of elements as OverpassElement[]) {
    const tags = raw?.tags;
    if (!tags || typeof tags !== 'object') continue;
    const name = sanitizeText(tags.name, 80);
    if (!name) continue;
    const lat = typeof raw.lat === 'number' ? raw.lat : raw.center?.lat;
    const lon = typeof raw.lon === 'number' ? raw.lon : raw.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const distanceM = haversineMeters(centerLat, centerLon, lat, lon);
    if (distanceM > clampRadius(radiusM) + 150) continue;
    const id = `${raw.type ?? 'node'}/${raw.id ?? `${lat},${lon}`}`;
    if (seenIds.has(id)) continue;
    // Duplicate removal: same normalised name at (almost) the same spot (e.g. node + way for one shop).
    const dedupeName = `${name.toLowerCase()}|${Math.round(lat * 500)}|${Math.round(lon * 500)}`;
    if (seenNames.has(dedupeName)) continue;
    seenIds.add(id);
    seenNames.add(dedupeName);

    const kind = toPlaceKind(tags.amenity, tags.shop);
    const cuisine = sanitizeText(tags.cuisine, 60);
    const addressParts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:postcode'], tags['addr:city']]
      .map((part) => sanitizeText(part, 50))
      .filter(Boolean);
    const openingHours = sanitizeText(tags.opening_hours, 90);
    const website = safeHttpUrl(tags.website) ?? safeHttpUrl(tags['contact:website']);
    const phone = sanitizeText(tags.phone ?? tags['contact:phone'], 40);
    const brand = detectBrand(tags);
    const dietary = classifyOsmDietary(tags);

    const place: NearbyPlace = {
      id,
      name,
      kind,
      lat,
      lon,
      distanceM: Math.round(distanceM),
      osmUrl: `https://www.openstreetmap.org/${raw.type ?? 'node'}/${raw.id ?? ''}`,
      dietaryStatus: dietary.status,
      dietaryEvidence: dietary.evidence,
    };
    if (brand) place.brand = brand;
    if (cuisine) place.cuisine = cuisine;
    if (addressParts.length > 0) place.address = addressParts.join(', ').slice(0, 180);
    if (openingHours) place.openingHours = openingHours;
    if (website) place.website = website;
    if (phone) place.phone = phone;
    places.push(place);
  }
  return places.sort((a, b) => a.distanceM - b.distanceM).slice(0, PLACE_RESULT_LIMIT);
}

/** External directions links. No paid routing API, no fabricated travel times. */
export function googleDirectionsUrl(place: Pick<NearbyPlace, 'lat' | 'lon'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
}

export function wazeDirectionsUrl(place: Pick<NearbyPlace, 'lat' | 'lon'>): string {
  return `https://waze.com/ul?ll=${place.lat},${place.lon}&navigate=yes`;
}

export function osmDirectionsUrl(place: Pick<NearbyPlace, 'lat' | 'lon'>): string {
  return `https://www.openstreetmap.org/directions?to=${place.lat}%2C${place.lon}`;
}

interface CachedPlaces {
  fetchedAt: number;
  center: { lat: number; lon: number };
  radiusM: number;
  places: NearbyPlace[];
}

function isCachedPlaces(value: unknown): value is CachedPlaces {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CachedPlaces>;
  return typeof v.fetchedAt === 'number' && Array.isArray(v.places);
}

export interface NearbyFetchOptions {
  fetchImpl?: typeof fetch;
  now?: number;
  force?: boolean;
  timeoutMs?: number;
  endpoints?: readonly string[];
  isOnline?: boolean;
}

/**
 * Nearby food places via the public Overpass API. One bounded request per call (no mirror
 * rotation, no auto-retry loop). If the request fails, returns stale cache when available;
 * otherwise throws PlacesUnavailableError so the UI can show its labelled fallback.
 */
export async function fetchNearbyPlaces(
  lat: number,
  lon: number,
  radiusM: number,
  options: NearbyFetchOptions = {},
): Promise<PlacesResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now();
  const timeoutMs = options.timeoutMs ?? PLACES_TIMEOUT_MS;
  const endpoints = options.endpoints ?? OVERPASS_ENDPOINTS;
  const radius = clampRadius(radiusM);
  const center = { lat: roundCoord(lat), lon: roundCoord(lon) };
  const key = placesCacheKey(center.lat, center.lon, radius);
  const cached = readJson<unknown>(key, null);

  if (!options.force && isCachedPlaces(cached) && now - cached.fetchedAt < PLACES_TTL_MS) {
    return { places: cached.places, source: 'cache', fetchedAt: cached.fetchedAt, stale: false, center, radiusM: radius };
  }

  const online = options.isOnline ?? (typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  if (!online) {
    if (isCachedPlaces(cached)) {
      return { places: cached.places, source: 'cache', fetchedAt: cached.fetchedAt, stale: true, center, radiusM: radius };
    }
    throw new PlacesUnavailableError('Device is offline', 'offline');
  }

  const query = buildOverpassQuery(center.lat, center.lon, radius);
  let lastCode: PlacesErrorCode = 'network';
  let lastMessage = 'Overpass request failed';

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', Accept: 'application/json' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) {
        lastCode = 'http';
        lastMessage = `Overpass HTTP ${res.status}`;
        continue;
      }
      let payload: unknown;
      try {
        payload = await res.json();
      } catch {
        lastCode = 'parse';
        lastMessage = 'Invalid Overpass JSON';
        continue;
      }
      const places = parseOverpassElements(payload, center.lat, center.lon, radius);
      const cacheEntry: CachedPlaces = { fetchedAt: now, center, radiusM: radius, places };
      writeJson(key, cacheEntry);
      return { places, source: 'live', fetchedAt: now, stale: false, center, radiusM: radius };
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      lastCode = aborted || (err instanceof Error && err.name === 'TimeoutError') ? 'timeout' : 'network';
      lastMessage = aborted ? 'Overpass request timed out' : err instanceof Error ? err.message : lastMessage;
    } finally {
      clearTimeout(timer);
    }
  }

  if (isCachedPlaces(cached)) {
    return { places: cached.places, source: 'cache', fetchedAt: cached.fetchedAt, stale: true, center, radiusM: radius };
  }
  throw new PlacesUnavailableError(lastMessage, lastCode);
}
