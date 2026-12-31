import type {
  DietaryPreference,
  EstablishmentDietaryStatus,
  Food,
  HalalGuidance,
  Lang,
} from '@/types';

/** Official Malaysian halal portal (JAKIM's Halal Malaysia). No API is called or scraped. */
export const OFFICIAL_HALAL_URL = 'https://www.halal.gov.my/';

export const DIETARY_STATUS_LABELS: Record<EstablishmentDietaryStatus, Record<Lang, string>> = {
  verified_halal: { ms: 'Halal disahkan', en: 'Verified halal' },
  reported_halal: { ms: 'Halal dilaporkan komuniti', en: 'Community-reported halal' },
  non_halal: { ms: 'Non-halal', en: 'Non-halal' },
  unknown: { ms: 'Status tidak diketahui', en: 'Status unknown' },
};

export const DIETARY_STATUS_NOTES: Record<EstablishmentDietaryStatus, Record<Lang, string>> = {
  verified_halal: {
    ms: 'Pensijilan rasmi daripada sumber berkuasa. Tiada pensijilan disahkan dalam data setempat ini.',
    en: 'Official certification from an authoritative source. No certification is verified in this local dataset.',
  },
  reported_halal: {
    ms: 'Tag komuniti OpenStreetMap (cth. diet:halal=yes). Bukan pensijilan JAKIM dan bukan bukti status cawangan.',
    en: 'OpenStreetMap community tag (e.g. diet:halal=yes). Not JAKIM certification and not proof for the branch.',
  },
  non_halal: {
    ms: 'Sumber menyatakan secara jelas ia non-halal (cth. diet:halal=no).',
    en: 'Source explicitly states non-halal (e.g. diet:halal=no).',
  },
  unknown: {
    ms: 'Maklumat tidak mencukupi. Jangan anggap ia halal atau non-halal.',
    en: 'Insufficient information. Do not assume either halal or non-halal.',
  },
};

export const HALAL_GUIDANCE_LABELS: Record<HalalGuidance, Record<Lang, string>> = {
  contains_non_halal: { ms: 'Mengandungi bahan non-halal', en: 'Contains non-halal ingredients' },
  variable: { ms: 'Resipi berbeza-beza', en: 'Recipe varies' },
  no_non_halal_ingredients: { ms: 'Tiada babi/alkohol direkodkan', en: 'No pork/alcohol recorded' },
  unknown: { ms: 'Bahan tidak diketahui', en: 'Ingredients unknown' },
};

/** Dish-level ingredient guidance derived from recorded tags. Never certification. */
export function dishHalalGuidance(food: Pick<Food, 'halalGuidance' | 'dietary'>): HalalGuidance {
  if (food.halalGuidance) return food.halalGuidance;
  if (
    food.dietary.includes('contains-pork')
    || food.dietary.includes('contains-wild-boar')
    || food.dietary.includes('contains-alcohol')
  ) {
    return 'contains_non_halal';
  }
  return 'no_non_halal_ingredients';
}

function normaliseTag(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function truthy(value: string): boolean {
  return value === 'yes' || value === 'only' || value === 'true' || value === '1';
}

function falsy(value: string): boolean {
  return value === 'no' || value === 'none' || value === 'false' || value === '0';
}

export interface DietaryClassification {
  status: EstablishmentDietaryStatus;
  /** Raw OSM tag values that produced this status, for honest UI notes. */
  evidence: string[];
}

/**
 * Classifies establishment dietary status from OpenStreetMap tags only.
 * OSM `diet:halal` / `halal` values are community-reported at best, so they map to
 * `reported_halal`, never `verified_halal`. `verified_halal` can only come from an
 * authoritative certification source applicable to that establishment.
 */
export function classifyOsmDietary(tags: Record<string, unknown>): DietaryClassification {
  const evidence: string[] = [];
  const halal = normaliseTag(tags['diet:halal'] ?? tags.halal);
  const nonHalal = normaliseTag(tags['diet:non_halal'] ?? tags['diet:non-halal'] ?? tags['non_halal']);
  const verified = normaliseTag(tags['halal:certified'] ?? tags['diet:halal:certified']);

  if (halal) evidence.push(`diet:halal=${halal}`);
  if (nonHalal) evidence.push(`diet:non_halal=${nonHalal}`);

  // An OSM tag is never enough for official verification, even if someone maps a flag.
  if (verified && verified !== 'no' && !halal) evidence.push(`halal:certified=${verified}`);

  const saysHalal = truthy(halal);
  const saysNonHalal = truthy(nonHalal) || falsy(halal);
  if (saysHalal && saysNonHalal) return { status: 'unknown', evidence };
  if (saysNonHalal) return { status: 'non_halal', evidence };
  if (saysHalal) return { status: 'reported_halal', evidence };
  return { status: 'unknown', evidence };
}

/**
 * Applies the user's dietary preference to establishments.
 * - halal: include verified_halal; exclude non_halal and unknown; include reported_halal only with explicit opt-in.
 * - non_halal: only explicitly non_halal; never classify unknown as non-halal.
 * - all: everything, with known status still shown.
 */
export function allowedByPreference(
  status: EstablishmentDietaryStatus,
  preference: DietaryPreference,
  allowReportedHalal: boolean,
): boolean {
  if (preference === 'all') return true;
  if (preference === 'non_halal') return status === 'non_halal';
  if (status === 'verified_halal') return true;
  if (status === 'reported_halal') return allowReportedHalal;
  return false;
}

/**
 * Dish eligibility under the dietary preference. Hard filter: never relaxed to pad results.
 * Halal preference keeps dishes with no recorded non-halal ingredients or `variable`/`unknown`
 * guidance out; variable recipes are excluded by default because they are not determinable.
 */
export function dishAllowedByPreference(
  food: Pick<Food, 'halalGuidance' | 'dietary'>,
  preference: DietaryPreference,
): boolean {
  if (preference === 'all') return true;
  const guidance = dishHalalGuidance(food);
  if (preference === 'halal') return guidance === 'no_non_halal_ingredients';
  return guidance === 'contains_non_halal';
}

/** Human explanation when Halal mode has no eligible establishments. */
export function halalEmptyExplanation(lang: Lang, allowReportedHalal: boolean): string {
  if (lang === 'en') {
    return allowReportedHalal
      ? 'No nearby places with verified or community-reported halal status were found. Unknown or non-halal places are excluded in Halal mode.'
      : 'No officially verified halal places were found in this area. Try a larger radius or explicitly allow community-reported (OpenStreetMap) halal tags. Unknown and non-halal places stay excluded.';
  }
  return allowReportedHalal
    ? 'Tiada tempat berdekatan dengan status halal disahkan atau dilaporkan komuniti ditemui. Tempat tidak diketahui atau non-halal dikecualikan dalam mod Halal.'
    : 'Tiada tempat dengan pengesahan halal rasmi ditemui di kawasan ini. Cuba radius lebih besar atau benarkan tag halal laporan komuniti (OpenStreetMap) secara jelas. Tempat tidak diketahui dan non-halal kekal dikecualikan.';
}
