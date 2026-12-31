import { describe, expect, it } from 'vitest';
import {
  DIETARY_STATUS_LABELS,
  HALAL_GUIDANCE_LABELS,
  OFFICIAL_HALAL_URL,
  allowedByPreference,
  classifyOsmDietary,
  dishAllowedByPreference,
  dishHalalGuidance,
  halalEmptyExplanation,
} from '@/lib/halal';
import type { EstablishmentDietaryStatus } from '@/types';

describe('OSM dietary classification', () => {
  it('maps OSM halal tags to community-reported status only, never verified_halal', () => {
    expect(classifyOsmDietary({ 'diet:halal': 'yes' })).toEqual({
      status: 'reported_halal',
      evidence: ['diet:halal=yes'],
    });
    expect(classifyOsmDietary({ halal: 'only' })).toEqual({
      status: 'reported_halal',
      evidence: ['diet:halal=only'],
    });
    // Even a mapped "certified" flag in OSM is still only community-contributed evidence.
    expect(classifyOsmDietary({ 'diet:halal': 'yes', 'halal:certified': 'yes' }).status).toBe('reported_halal');
    expect(classifyOsmDietary({ 'halal:certified': 'yes' }).status).toBe('unknown');
  });

  it('maps explicit non-halal tags to non_halal and conflicting tags to unknown', () => {
    expect(classifyOsmDietary({ 'diet:halal': 'no' })).toEqual({
      status: 'non_halal',
      evidence: ['diet:halal=no'],
    });
    expect(classifyOsmDietary({ 'diet:non_halal': 'yes' }).status).toBe('non_halal');
    expect(classifyOsmDietary({ 'diet:halal': 'no', 'diet:non_halal': 'yes' }).status).toBe('non_halal');
    const conflict = classifyOsmDietary({ 'diet:halal': 'yes', 'diet:non_halal': 'yes' });
    expect(conflict.status).toBe('unknown');
    expect(conflict.evidence).toHaveLength(2);
  });

  it('leaves absent, empty or unrecognised tags as unknown with no inference from other tags', () => {
    expect(classifyOsmDietary({}).status).toBe('unknown');
    expect(classifyOsmDietary({ 'diet:halal': '' }).status).toBe('unknown');
    expect(classifyOsmDietary({ 'diet:halal': 'maybe' }).status).toBe('unknown');
    expect(classifyOsmDietary({ name: 'Restoran India Muslim', cuisine: 'indian' }).status).toBe('unknown');
    expect(classifyOsmDietary({ name: 'Non-Halal Cafe', amenity: 'restaurant' }).status).toBe('unknown');
  });
});

describe('dietary preference filtering', () => {
  const statuses: EstablishmentDietaryStatus[] = ['verified_halal', 'reported_halal', 'non_halal', 'unknown'];

  it('Halal includes verified places, excludes non-halal/unknown and includes reported only on explicit opt-in', () => {
    expect(statuses.filter((status) => allowedByPreference(status, 'halal', false))).toEqual(['verified_halal']);
    expect(statuses.filter((status) => allowedByPreference(status, 'halal', true))).toEqual(['verified_halal', 'reported_halal']);
  });

  it('Non-Halal includes only explicit non-halal places, never unknown', () => {
    expect(statuses.filter((status) => allowedByPreference(status, 'non_halal', false))).toEqual(['non_halal']);
    expect(statuses.filter((status) => allowedByPreference(status, 'non_halal', true))).toEqual(['non_halal']);
  });

  it('All includes every status so known dietary labels remain visible', () => {
    expect(statuses.filter((status) => allowedByPreference(status, 'all', false))).toEqual(statuses);
  });

  it('dish preference is a hard filter on recorded guidance only', () => {
    expect(dishAllowedByPreference({ halalGuidance: 'no_non_halal_ingredients', dietary: [] }, 'halal')).toBe(true);
    expect(dishAllowedByPreference({ halalGuidance: 'variable', dietary: [] }, 'halal')).toBe(false);
    expect(dishAllowedByPreference({ halalGuidance: 'unknown', dietary: [] }, 'halal')).toBe(false);
    expect(dishAllowedByPreference({ halalGuidance: 'contains_non_halal', dietary: ['contains-pork'] }, 'halal')).toBe(false);

    expect(dishAllowedByPreference({ halalGuidance: 'contains_non_halal', dietary: [] }, 'non_halal')).toBe(true);
    expect(dishAllowedByPreference({ halalGuidance: 'variable', dietary: [] }, 'non_halal')).toBe(false);
    expect(dishAllowedByPreference({ halalGuidance: 'no_non_halal_ingredients', dietary: [] }, 'non_halal')).toBe(false);
    expect(dishAllowedByPreference({ halalGuidance: 'unknown', dietary: [] }, 'non_halal')).toBe(false);

    for (const guidance of ['contains_non_halal', 'variable', 'no_non_halal_ingredients', 'unknown'] as const) {
      expect(dishAllowedByPreference({ halalGuidance: guidance, dietary: [] }, 'all')).toBe(true);
    }
  });

  it('derives dish guidance from dietary tags only when no explicit guidance is present', () => {
    expect(dishHalalGuidance({ halalGuidance: 'variable', dietary: [] })).toBe('variable');
    expect(dishHalalGuidance({ dietary: ['contains-pork'] } as never)).toBe('contains_non_halal');
    expect(dishHalalGuidance({ dietary: ['contains-alcohol'] } as never)).toBe('contains_non_halal');
    expect(dishHalalGuidance({ dietary: ['contains-seafood'] } as never)).toBe('no_non_halal_ingredients');
  });

  it('explains Halal empty results honestly and links the official portal constant', () => {
    expect(OFFICIAL_HALAL_URL).toBe('https://www.halal.gov.my/');
    expect(halalEmptyExplanation('ms', false)).toContain('pengesahan halal rasmi');
    expect(halalEmptyExplanation('ms', true)).toContain('dilaporkan komuniti');
    expect(halalEmptyExplanation('en', false).toLowerCase()).toContain('no officially verified halal');
    expect(halalEmptyExplanation('en', true)).toContain('community-reported');
    // Copy is present for every status and guidance label in both languages.
    for (const status of statuses) {
      expect(DIETARY_STATUS_LABELS[status].ms.length).toBeGreaterThan(2);
      expect(DIETARY_STATUS_LABELS[status].en.length).toBeGreaterThan(2);
    }
    for (const key of Object.keys(HALAL_GUIDANCE_LABELS) as Array<keyof typeof HALAL_GUIDANCE_LABELS>) {
      expect(HALAL_GUIDANCE_LABELS[key].ms.length).toBeGreaterThan(2);
      expect(HALAL_GUIDANCE_LABELS[key].en.length).toBeGreaterThan(2);
    }
  });
});
