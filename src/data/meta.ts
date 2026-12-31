import type { Category, DietaryTag, Meal, ModeId, Mood, RegionKey, StateKey, WeatherKind } from '@/types';

export const STATE_KEYS: StateKey[] = [
  'johor', 'kedah', 'kelantan', 'melaka', 'negeri_sembilan', 'pahang', 'perak', 'perlis',
  'pulau_pinang', 'sabah', 'sarawak', 'selangor', 'terengganu', 'kuala_lumpur', 'labuan', 'putrajaya',
];

export const REGION_KEYS: RegionKey[] = ['nationwide', ...STATE_KEYS];

export const CATEGORY_KEYS: Category[] = ['nasi', 'mi', 'lauk', 'roti', 'sup', 'snek', 'kuih', 'pencuci_mulut', 'minuman'];
export const MEAL_KEYS: Meal[] = ['sarapan', 'tengah_hari', 'malam', 'snek', 'lewat_malam'];
export const MOOD_KEYS: Mood[] = ['pedas', 'berkuah', 'rangup', 'manis', 'sihat', 'berat', 'ringan', 'tradisional'];
export const WEATHER_KEYS: WeatherKind[] = ['hujan', 'panas', 'sejuk'];
export const MODE_KEYS: ModeId[] = ['pokai', 'student', 'baru-gaji', 'hujan', 'diet-esok', 'cuaca'];

export const DIETARY_TAGS: DietaryTag[] = [
  'vegetarian-friendly', 'vegan-friendly', 'contains-pork', 'contains-wild-boar', 'contains-beef',
  'contains-seafood', 'contains-egg', 'contains-dairy', 'contains-gluten', 'contains-alcohol',
  'spicy', 'fried', 'grilled', 'soup', 'cooling',
];

export const DIET_AVOID_TAGS: DietaryTag[] = [
  'contains-pork', 'contains-wild-boar', 'contains-beef', 'contains-seafood', 'contains-alcohol',
];

export const PRICE_BOUNDS = { min: 1, max: 50 } as const;

export const FALLBACK_IMAGE = 'food/fallback.svg';
