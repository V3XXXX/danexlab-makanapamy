import { describe, expect, it } from 'vitest';
import {
  eligibleEstablishments,
  explainEstablishment,
  matchesCuisine,
  pickEstablishment,
  scoreEstablishment,
  sortEstablishments,
  withPreciseDistances,
  type EstablishmentFilters,
} from '@/lib/placeRecommend';
import type { NearbyPlace } from '@/lib/places';

function place(overrides: Partial<NearbyPlace> & { id: string; name: string; distanceM: number }): NearbyPlace {
  return {
    kind: 'restaurant',
    lat: 3.14,
    lon: 101.69,
    osmUrl: 'https://www.openstreetmap.org/node/1',
    dietaryStatus: 'unknown',
    dietaryEvidence: [],
    ...overrides,
  };
}

const PLACES: NearbyPlace[] = [
  place({ id: 'kfc', name: 'KFC Bukit Bintang', brand: 'KFC', kind: 'fast_food', distanceM: 450, cuisine: 'burger; chicken', dietaryStatus: 'reported_halal', dietaryEvidence: ['diet:halal=yes'], openingHours: 'Mo-Su 10:00-22:00' }),
  place({ id: 'mcd', name: "McDonald's Bukit Bintang", brand: "McDonald's", kind: 'fast_food', distanceM: 300, dietaryStatus: 'non_halal', dietaryEvidence: ['diet:halal=no'] }),
  place({ id: 'kopi', name: 'Kopi Corner', kind: 'cafe', distanceM: 900 }),
  place({ id: 'sushi', name: 'Sushi Zen', kind: 'restaurant', distanceM: 1500, cuisine: 'japanese; sushi', dietaryStatus: 'reported_halal', dietaryEvidence: ['diet:halal=yes'] }),
  place({ id: 'verified', name: 'Certified Halal Kitchen', kind: 'restaurant', distanceM: 2000, dietaryStatus: 'verified_halal' }),
];

const ALL: EstablishmentFilters = { preference: 'all', allowReportedHalal: false };

describe('precise in-memory origin distances', () => {
  it('recomputes approximate distance from a transient precise origin without mutating cached places', () => {
    const placeAt = place({ id: 'near-jalan', name: 'Near Jalan', lat: 3.1405, lon: 101.687, distanceM: 338 });
    const coarse = [placeAt];
    const precise = withPreciseDistances(coarse, { lat: 3.139612, lon: 101.686912 });
    expect(precise[0]!.distanceM).toBe(99);
    expect(coarse[0]!.distanceM).toBe(338);
    expect(withPreciseDistances(coarse, null)).toBe(coarse);
    expect(withPreciseDistances(coarse, { lat: Number.NaN, lon: 101.69 })).toBe(coarse);
  });
});

describe('establishment eligibility', () => {
  it('never infers halal status and enforces preference strictly', () => {
    expect(eligibleEstablishments(PLACES, ALL).map((item) => item.id)).toEqual(['kfc', 'mcd', 'kopi', 'sushi', 'verified']);
    expect(eligibleEstablishments(PLACES, { preference: 'halal', allowReportedHalal: false }).map((item) => item.id)).toEqual(['verified']);
    expect(eligibleEstablishments(PLACES, { preference: 'halal', allowReportedHalal: true }).map((item) => item.id)).toEqual(['kfc', 'sushi', 'verified']);
    expect(eligibleEstablishments(PLACES, { preference: 'non_halal', allowReportedHalal: true }).map((item) => item.id)).toEqual(['mcd']);
  });

  it('applies optional kind filter on top of the hard dietary filter', () => {
    expect(eligibleEstablishments(PLACES, { ...ALL, kind: 'cafe' }).map((item) => item.id)).toEqual(['kopi']);
    expect(eligibleEstablishments(PLACES, { ...ALL, kind: 'fast_food' }).map((item) => item.id)).toEqual(['kfc', 'mcd']);
    expect(eligibleEstablishments(PLACES, { preference: 'halal', allowReportedHalal: false, kind: 'fast_food' })).toEqual([]);
  });

  it('matches cuisines only from actual OSM cuisine, name, brand or kind text', () => {
    const kfc = PLACES[0]!;
    const kopi = PLACES[2]!;
    const mcd = PLACES[1]!;
    expect(matchesCuisine(kfc, 'chicken')).toBe(true);
    expect(matchesCuisine(kfc, 'burger')).toBe(true);
    expect(matchesCuisine(kfc, 'fast_food')).toBe(true);
    expect(matchesCuisine(kopi, 'cafe')).toBe(true);
    expect(matchesCuisine(kopi, 'korean')).toBe(false);
    expect(matchesCuisine(mcd, 'malaysian')).toBe(false);
    expect(matchesCuisine(kopi, '')).toBe(true);
    expect(eligibleEstablishments(PLACES, { ...ALL, cuisine: 'japanese' }).map((item) => item.id)).toEqual(['sushi']);
    expect(eligibleEstablishments(PLACES, { preference: 'halal', allowReportedHalal: false, cuisine: 'japanese' })).toEqual([]);
  });
});

describe('establishment scoring, reasons, sorting and picks', () => {
  it('scores nearer and preference-matching places higher without inventing prices or ratings', () => {
    const near = place({ id: 'near', name: 'Near', distanceM: 100 });
    const far = place({ id: 'far', name: 'Far', distanceM: 2800 });
    expect(scoreEstablishment(near, ALL, 'seed')).toBeGreaterThan(scoreEstablishment(far, ALL, 'seed'));
    const halalFilters: EstablishmentFilters = { preference: 'halal', allowReportedHalal: true };
    expect(scoreEstablishment(PLACES[4]!, halalFilters, 'seed')).toBeGreaterThan(scoreEstablishment(PLACES[2]!, { ...halalFilters, preference: 'all' }, 'seed'));
    // Deterministic for the same seed.
    expect(scoreEstablishment(PLACES[0]!, ALL, 'abc')).toBe(scoreEstablishment(PLACES[0]!, ALL, 'abc'));
    const score = scoreEstablishment(PLACES[0]!, ALL, 'abc');
    expect(Number.isFinite(score)).toBe(true);
  });

  it('returns explainable reason keys from real attributes', () => {
    expect(explainEstablishment(PLACES[0]!, { preference: 'halal', allowReportedHalal: true, cuisine: 'chicken' })).toEqual(
      ['near', 'cuisineMatch', 'reportedHalal'],
    );
    expect(explainEstablishment(PLACES[4]!, { preference: 'halal', allowReportedHalal: false })).toEqual(
      expect.arrayContaining(['verifiedHalal']),
    );
    expect(explainEstablishment(PLACES[1]!, { preference: 'non_halal', allowReportedHalal: false })).toEqual(
      expect.arrayContaining(['near', 'nonHalal']),
    );
    const plainFar = place({ id: 'plain', name: 'Plain', distanceM: 2500 });
    expect(explainEstablishment(plainFar, ALL)).toEqual(['nearbyOption']);
  });

  it('sorts by nearest, recommended, cuisine match and dietary confidence', () => {
    expect(sortEstablishments(PLACES, ALL, 'nearest').map((item) => item.id)).toEqual(['mcd', 'kfc', 'kopi', 'sushi', 'verified']);
    expect(sortEstablishments(PLACES, ALL, 'dietary').map((item) => item.id)[0]).toBe('verified');
    const byCuisine = sortEstablishments(PLACES, { ...ALL, cuisine: 'japanese' }, 'cuisine');
    expect(byCuisine[0]?.id).toBe('sushi');
    const recommended = sortEstablishments(PLACES, ALL, 'recommended', 'seed');
    expect(recommended).toHaveLength(PLACES.length);
    expect(recommended.map((item) => item.id).sort()).toEqual(PLACES.map((item) => item.id).sort());
    // Input array is not mutated.
    expect(PLACES.map((item) => item.id)).toEqual(['kfc', 'mcd', 'kopi', 'sushi', 'verified']);
  });

  it('picks deterministically and avoids repeating the excluded place when alternatives exist', () => {
    const first = pickEstablishment(PLACES, { preference: 'halal', allowReportedHalal: true }, 'seed-1');
    expect(first).not.toBeNull();
    expect(first?.totalEligible).toBe(3);
    expect(['kfc', 'sushi', 'verified']).toContain(first?.choice.id);
    const again = pickEstablishment(PLACES, { preference: 'halal', allowReportedHalal: true }, 'seed-1');
    expect(again?.choice.id).toBe(first?.choice.id);

    for (let index = 0; index < 6; index++) {
      const next = pickEstablishment(PLACES, { preference: 'halal', allowReportedHalal: true }, `seed-${index}`, 'verified');
      expect(next?.choice.id).not.toBe('verified');
    }
    expect(pickEstablishment(PLACES.slice(0, 4), { preference: 'halal', allowReportedHalal: false }, 'seed')).toBeNull();
  });
});
