import { describe, expect, it } from 'vitest';
import {
  GOOGLE_MAPS_DIRECTIONS_BASE,
  GOOGLE_MAPS_SEARCH_BASE,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  dishGoogleMapsTerm,
  establishmentGoogleMapsTerm,
} from '@/lib/mapsLinks';
import { GOOGLE_PLACES_ENABLED, PROVIDER_REGISTRY, googlePlacesDisabledReason } from '@/lib/placeProviders';

describe('official Google Maps URL builders', () => {
  it('uses the documented universal API=1 bases without any API key', () => {
    expect(GOOGLE_MAPS_SEARCH_BASE).toBe('https://www.google.com/maps/search/?api=1');
    expect(GOOGLE_MAPS_DIRECTIONS_BASE).toBe('https://www.google.com/maps/dir/?api=1');
    const url = buildGoogleMapsSearchUrl('Nasi Lemak');
    expect(url.startsWith(`${GOOGLE_MAPS_SEARCH_BASE}&query=`)).toBe(true);
    expect(url).not.toMatch(/key=|apikey|token/i);
  });

  it('makes dish searches location-aware with coarse rounded coordinates', () => {
    const url = buildGoogleMapsSearchUrl('Nasi Lemak restaurant', { lat: 3.139612, lon: 101.686912 });
    expect(decodeURIComponent(url)).toBe('https://www.google.com/maps/search/?api=1&query=Nasi Lemak restaurant near 3.14,101.69');

    const labelled = buildGoogleMapsSearchUrl('sushi', { lat: 5.4141, lon: 100.3288, label: 'George Town' });
    expect(decodeURIComponent(labelled)).toContain('sushi near 5.41,100.33');
  });

  it('falls back to a Malaysia-scoped search without a location and cleans terms', () => {
    expect(decodeURIComponent(buildGoogleMapsSearchUrl('  char   kway   teow '))).toBe(
      'https://www.google.com/maps/search/?api=1&query=char kway teow Malaysia',
    );
    expect(decodeURIComponent(buildGoogleMapsSearchUrl(''))).toBe(
      'https://www.google.com/maps/search/?api=1&query=Malaysia',
    );
    expect(buildGoogleMapsSearchUrl('x'.repeat(300)).length).toBeLessThan(300);
  });

  it('builds directions to the original public establishment coordinates without rounding or inventing an origin', () => {
    const url = buildGoogleMapsDirectionsUrl({ lat: 3.1405, lon: 101.687 }, 'walking');
    expect(url).toBe('https://www.google.com/maps/dir/?api=1&destination=3.1405%2C101.687&travelmode=walking');
    expect(url).not.toContain('origin=');
    expect(url).not.toMatch(/key=|apikey|token/i);
    const plain = buildGoogleMapsDirectionsUrl({ lat: 3.1405, lon: 101.687 });
    expect(plain).toBe('https://www.google.com/maps/dir/?api=1&destination=3.1405%2C101.687');
    // Full OpenStreetMap precision is preserved, never truncated to 2 decimal places.
    const precise = buildGoogleMapsDirectionsUrl({ lat: 3.1396124, lon: 101.6869126 });
    expect(decodeURIComponent(precise)).toBe('https://www.google.com/maps/dir/?api=1&destination=3.1396124,101.6869126');
    expect(decodeURIComponent(precise)).not.toContain('destination=3.14,101.69');
  });

  it('composes honest search terms for dishes and actual establishments', () => {
    expect(dishGoogleMapsTerm('Nasi Lemak', 'Malaysian')).toBe('Nasi Lemak Malaysian restaurant');
    expect(dishGoogleMapsTerm('Sushi', null)).toBe('Sushi restaurant');
    expect(establishmentGoogleMapsTerm({ name: 'KFC Bukit Bintang', brand: 'KFC', address: 'Jalan Bukit Bintang' })).toBe('KFC Bukit Bintang');
    expect(establishmentGoogleMapsTerm({ name: 'Kopi Corner', address: 'Jalan Contoh' })).toBe('Kopi Corner, Jalan Contoh');
    expect(establishmentGoogleMapsTerm({ name: 'Kopi Corner' })).toBe('Kopi Corner');
  });
});

describe('optional place provider registry', () => {
  it('keeps Google Places API disabled by default and OpenStreetMap enabled', () => {
    expect(GOOGLE_PLACES_ENABLED).toBe(false);
    const osm = PROVIDER_REGISTRY.find((provider) => provider.id === 'osm-overpass');
    const google = PROVIDER_REGISTRY.find((provider) => provider.id === 'google-places');
    expect(osm?.enabled).toBe(true);
    expect(google?.enabled).toBe(false);
    expect(googlePlacesDisabledReason()).toContain('disabled');
  });
});
