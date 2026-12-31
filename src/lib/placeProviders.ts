import type { PlacesResult } from './places';

/**
 * Optional nearby-place provider architecture. OpenStreetMap/Overpass is the only enabled
 * provider. An optional Google Places provider is intentionally disabled and not implemented:
 * Google Places API requires a billed API key and cannot operate within the RM0 budget.
 * Enabling it would need explicit owner approval, billing changes and a server-side/proxy key.
 */
export interface PlaceProvider {
  id: 'osm-overpass' | 'google-places';
  label: string;
  enabled: boolean;
  /** Returns nearby establishments for the given coarse centre/radius. */
  search(lat: number, lon: number, radiusM: number): Promise<PlacesResult>;
}

export const GOOGLE_PLACES_ENABLED = false;

export function googlePlacesDisabledReason(): string {
  return 'Google Places API is disabled by default: it requires billing/API key and violates the RM0 operating budget. MakanApaMY uses OpenStreetMap/Overpass for discovery and official Google Maps URLs for search/directions.';
}

export const PROVIDER_REGISTRY: ReadonlyArray<Pick<PlaceProvider, 'id' | 'label' | 'enabled'>> = [
  { id: 'osm-overpass', label: 'OpenStreetMap / Overpass', enabled: true },
  { id: 'google-places', label: 'Google Places API (optional, disabled)', enabled: GOOGLE_PLACES_ENABLED },
];
