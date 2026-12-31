import type { DietaryPreference, EstablishmentDietaryStatus, WeatherKind } from '@/types';
import { allowedByPreference } from './halal';
import { hashString, mulberry32 } from './recommend';
import { haversineMeters, type NearbyPlace, type PlaceKind } from './places';

export interface PreciseOrigin {
  lat: number;
  lon: number;
}

/**
 * Recomputes approximate distance to each establishment from an in-memory precise GPS origin.
 * The origin is never persisted or sent anywhere; when absent (manual location or after reload)
 * the coarse-centre distances from the Overpass result are kept.
 */
export function withPreciseDistances(places: NearbyPlace[], origin: PreciseOrigin | null | undefined): NearbyPlace[] {
  if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) return places;
  return places.map((place) => ({
    ...place,
    distanceM: Math.round(haversineMeters(origin.lat, origin.lon, place.lat, place.lon)),
  }));
}

export type PlaceSort = 'nearest' | 'recommended' | 'cuisine' | 'dietary';

export interface EstablishmentFilters {
  preference: DietaryPreference;
  allowReportedHalal: boolean;
  /** Optional cuisine query, e.g. "korean" or "fast_food". Matched against OSM cuisine/name/kind. */
  cuisine?: string | null;
  /** Optional kind filter (fast_food, cafe, ...). */
  kind?: PlaceKind | null;
  weather?: WeatherKind | null;
}

const STATUS_RANK: Record<EstablishmentDietaryStatus, number> = {
  verified_halal: 4,
  reported_halal: 3,
  non_halal: 2,
  unknown: 1,
};

function normalise(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** True when actual OSM cuisine/name/kind text supports the requested cuisine. Never inferred. */
export function matchesCuisine(place: NearbyPlace, cuisine: string): boolean {
  const needle = normalise(cuisine);
  if (!needle) return true;
  const parts = [
    place.cuisine ?? '',
    place.name,
    place.brand ?? '',
    place.kind.replace(/_/g, ' '),
  ].map(normalise);
  // Multi-value OSM cuisine tags are semicolon separated.
  const tokens = parts.flatMap((part) => part.split(/[;,]/)).map(normalise);
  return tokens.some((token) => token.includes(needle) || needle.includes(token) && token.length >= 3);
}

/**
 * Applies hard dietary exclusions first, then optional cuisine/kind filters.
 * Mandatory preference is never relaxed to increase result count.
 */
export function eligibleEstablishments(places: NearbyPlace[], filters: EstablishmentFilters): NearbyPlace[] {
  return places.filter((place) => {
    if (!allowedByPreference(place.dietaryStatus, filters.preference, filters.allowReportedHalal)) return false;
    if (filters.kind && place.kind !== filters.kind) return false;
    if (filters.cuisine && !matchesCuisine(place, filters.cuisine)) return false;
    return true;
  });
}

function weatherAffinity(place: NearbyPlace, weather: WeatherKind | null | undefined): number {
  if (!weather) return 0;
  const text = normalise(`${place.cuisine ?? ''} ${place.kind}`);
  const warm = /(soup|noodle|ramen|steamboat|mamak|indian|malaysian|thai|korean|middle eastern|arab|hot pot|sup)/.test(text);
  const cool = /(ice cream|dessert|cafe|bakery|beverage|juice|coffee|western|salad)/.test(text);
  if (weather === 'hujan' || weather === 'sejuk') return warm ? 8 : 0;
  if (weather === 'panas') return cool ? 5 : 0;
  return 0;
}

/** Deterministic, explainable score for a real establishment. No price or rating is invented. */
export function scoreEstablishment(place: NearbyPlace, filters: EstablishmentFilters, seed = 'makanapamy'): number {
  const radius = Math.max(1, 1000);
  const proximity = Math.max(0, 1 - Math.min(place.distanceM, radius) / radius) * 40;
  let score = 25 + proximity;
  if (filters.preference === 'halal') {
    if (place.dietaryStatus === 'verified_halal') score += 18;
    else if (place.dietaryStatus === 'reported_halal') score += 12;
  } else if (filters.preference === 'non_halal') {
    if (place.dietaryStatus === 'non_halal') score += 15;
  } else if (place.dietaryStatus !== 'unknown') {
    score += 4;
  }
  if (filters.cuisine) score += matchesCuisine(place, filters.cuisine) ? 22 : 0;
  if (place.brand) score += 4;
  if (place.openingHours) score += 2;
  if (place.website || place.phone) score += 1;
  score += weatherAffinity(place, filters.weather);
  const jitter = ((hashString(`${seed}:${place.id}`) % 1000) / 1000) * 4;
  return Math.round((score + jitter) * 100) / 100;
}

export function explainEstablishment(place: NearbyPlace, filters: EstablishmentFilters): string[] {
  const reasons: string[] = [];
  if (place.distanceM <= 1000) reasons.push('near');
  if (filters.cuisine && matchesCuisine(place, filters.cuisine)) reasons.push('cuisineMatch');
  if (filters.preference === 'halal' && place.dietaryStatus === 'reported_halal') reasons.push('reportedHalal');
  if (filters.preference === 'non_halal' && place.dietaryStatus === 'non_halal') reasons.push('nonHalal');
  if (filters.preference === 'halal' && place.dietaryStatus === 'verified_halal') reasons.push('verifiedHalal');
  const weatherBoost = weatherAffinity(place, filters.weather);
  if (weatherBoost > 0) reasons.push(filters.weather === 'panas' ? 'weatherCool' : 'weatherWarm');
  if (place.openingHours) reasons.push('hasHours');
  if (reasons.length === 0) reasons.push('nearbyOption');
  return [...new Set(reasons)].slice(0, 3);
}

export function sortEstablishments(places: NearbyPlace[], filters: EstablishmentFilters, sort: PlaceSort, seed = 'makanapamy'): NearbyPlace[] {
  const copy = [...places];
  if (sort === 'nearest') return copy.sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name));
  if (sort === 'cuisine') {
    const needle = filters.cuisine ? normalise(filters.cuisine) : '';
    return copy.sort((a, b) => {
      const match = (place: NearbyPlace) => (needle && matchesCuisine(place, needle) ? 0 : 1);
      return match(a) - match(b) || a.distanceM - b.distanceM || a.name.localeCompare(b.name);
    });
  }
  if (sort === 'dietary') {
    return copy.sort((a, b) => STATUS_RANK[b.dietaryStatus] - STATUS_RANK[a.dietaryStatus] || a.distanceM - b.distanceM || a.name.localeCompare(b.name));
  }
  return copy.sort((a, b) => scoreEstablishment(b, filters, seed) - scoreEstablishment(a, filters, seed) || a.distanceM - b.distanceM);
}

export interface PlacePickResult {
  choice: NearbyPlace;
  reasons: string[];
  ranked: NearbyPlace[];
  poolSize: number;
  totalEligible: number;
}

/** Weighted-seeded pick among eligible establishments; avoids repeating the last pick when possible. */
export function pickEstablishment(
  places: NearbyPlace[],
  filters: EstablishmentFilters,
  seed: string,
  excludeId?: string | null,
): PlacePickResult | null {
  const eligible = eligibleEstablishments(places, filters);
  if (eligible.length === 0) return null;
  const ranked = eligible
    .map((place) => ({ place, score: scoreEstablishment(place, filters, seed) }))
    .sort((a, b) => b.score - a.score || a.place.distanceM - b.place.distanceM || a.place.name.localeCompare(b.place.name))
    .map((item) => item.place);
  const topScore = scoreEstablishment(ranked[0]!, filters, seed);
  let window = ranked.filter((place) => scoreEstablishment(place, filters, seed) >= topScore - 14).slice(0, 8);
  if (excludeId && window.length > 1) {
    const withoutExcluded = window.filter((place) => place.id !== excludeId);
    if (withoutExcluded.length > 0) window = withoutExcluded;
  }
  const rng = mulberry32(hashString(`${seed}:place-window`));
  const index = Math.min(window.length - 1, Math.floor(rng() * window.length));
  const choice = window[index] ?? ranked[0]!;
  return {
    choice,
    reasons: explainEstablishment(choice, filters),
    ranked,
    poolSize: window.length,
    totalEligible: ranked.length,
  };
}
