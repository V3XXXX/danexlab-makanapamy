/**
 * Official Google Maps URLs only (https://developers.google.com/maps/documentation/urls/get-started).
 * No API key, no billing, no scraping, no embedded Google map. Universal links open the Google Maps
 * app when installed on Android/iOS, otherwise Google Maps in the browser.
 */

export const GOOGLE_MAPS_SEARCH_BASE = 'https://www.google.com/maps/search/?api=1';
export const GOOGLE_MAPS_DIRECTIONS_BASE = 'https://www.google.com/maps/dir/?api=1';

export interface GoogleMapsLocation {
  lat: number;
  lon: number;
  /** Human-readable area label; optional, helps when coordinates are coarse. */
  label?: string;
}

function coarse(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function cleanTerm(term: string): string {
  return term.replace(/\s+/g, ' ').trim().slice(0, 120);
}

/**
 * Builds an official Google Maps search URL for a dish, cuisine, brand or establishment.
 * With a selected location the query is made location-aware using the coarse (2 d.p.) coordinate
 * or area label. Without one, the search is scoped to Malaysia rather than the user's device.
 */
export function buildGoogleMapsSearchUrl(term: string, location?: GoogleMapsLocation | null, fallbackArea = 'Malaysia'): string {
  const base = cleanTerm(term);
  if (!base) return `${GOOGLE_MAPS_SEARCH_BASE}&query=${encodeURIComponent(fallbackArea)}`;
  let query = base;
  if (location && Number.isFinite(location.lat) && Number.isFinite(location.lon)) {
    query = `${base} near ${coarse(location.lat)},${coarse(location.lon)}`;
  } else if (location?.label) {
    query = `${base} near ${cleanTerm(location.label)}`;
  } else {
    query = `${base} ${fallbackArea}`;
  }
  return `${GOOGLE_MAPS_SEARCH_BASE}&query=${encodeURIComponent(query)}`;
}

/**
 * Builds an official Google Maps directions URL to a public establishment's original coordinates
 * (as published in OpenStreetMap). The destination is intentionally NOT rounded to 2 d.p. so the
 * link points at the actual establishment; user GPS coordinates are never used here. No origin is
 * supplied so Google Maps uses the user's current location; no travel time or route is calculated
 * by the app.
 */
export function buildGoogleMapsDirectionsUrl(destination: { lat: number; lon: number }, travelMode?: 'driving' | 'walking' | 'transit' | 'bicycling'): string {
  const dest = `${destination.lat},${destination.lon}`;
  const mode = travelMode ? `&travelmode=${travelMode}` : '';
  return `${GOOGLE_MAPS_DIRECTIONS_BASE}&destination=${encodeURIComponent(dest)}${mode}`;
}

/** Search query for a dish recommendation: dish name plus optional cuisine label and area. */
export function dishGoogleMapsTerm(dishName: string, cuisineLabel?: string | null): string {
  const name = cleanTerm(dishName);
  return cuisineLabel ? `${name} ${cleanTerm(cuisineLabel)} restaurant` : `${name} restaurant`;
}

/** Search query for an actual returned establishment. Never invents a branch or address. */
export function establishmentGoogleMapsTerm(place: { name: string; brand?: string; address?: string }): string {
  if (place.brand) return cleanTerm(place.name);
  if (place.address) return cleanTerm(`${place.name}, ${place.address}`);
  return cleanTerm(place.name);
}
