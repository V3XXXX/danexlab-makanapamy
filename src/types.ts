export type Lang = 'ms' | 'en';

export type Meal = 'sarapan' | 'tengah_hari' | 'malam' | 'snek' | 'lewat_malam';

export type WeatherKind = 'hujan' | 'panas' | 'sejuk';

export type Mood = 'pedas' | 'berkuah' | 'rangup' | 'manis' | 'sihat' | 'berat' | 'ringan' | 'tradisional';

export type Category =
  | 'nasi'
  | 'mi'
  | 'lauk'
  | 'roti'
  | 'sup'
  | 'snek'
  | 'kuih'
  | 'pencuci_mulut'
  | 'minuman';

export type DietaryTag =
  | 'vegetarian-friendly'
  | 'vegan-friendly'
  | 'contains-pork'
  | 'contains-wild-boar'
  | 'contains-beef'
  | 'contains-seafood'
  | 'contains-egg'
  | 'contains-dairy'
  | 'contains-gluten'
  | 'contains-alcohol'
  | 'spicy'
  | 'fried'
  | 'grilled'
  | 'soup'
  | 'cooling';

export type StateKey =
  | 'johor'
  | 'kedah'
  | 'kelantan'
  | 'melaka'
  | 'negeri_sembilan'
  | 'pahang'
  | 'perak'
  | 'perlis'
  | 'pulau_pinang'
  | 'sabah'
  | 'sarawak'
  | 'selangor'
  | 'terengganu'
  | 'kuala_lumpur'
  | 'labuan'
  | 'putrajaya';

export type RegionKey = StateKey | 'nationwide';

export type Cuisine =
  | 'malaysia'
  | 'fast_food'
  | 'western'
  | 'japanese'
  | 'korean'
  | 'chinese'
  | 'indian'
  | 'thai'
  | 'indonesian'
  | 'middle_eastern'
  | 'italian'
  | 'vietnamese'
  | 'cafe'
  | 'bakery'
  | 'dessert'
  | 'seafood'
  | 'vegetarian';

/**
 * Ingredient/preparation guidance for a dish. This is NOT halal certification and never a
 * religious ruling. `variable` means recipes commonly differ (e.g. pork or chicken broth),
 * so no universal status is assigned.
 */
export type HalalGuidance = 'contains_non_halal' | 'variable' | 'no_non_halal_ingredients' | 'unknown';

/** User-selected preference. Never inferred and never preselected for a new user. */
export type DietaryPreference = 'halal' | 'non_halal' | 'all';

/** Two recommendation modes: pick a dish, or pick a real nearby establishment. */
export type RecommendationMode = 'dish' | 'place';

/** Establishment dietary status model. `verified_halal` requires an authoritative certification source. */
export type EstablishmentDietaryStatus = 'verified_halal' | 'reported_halal' | 'non_halal' | 'unknown';

export interface ImageCredit {
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  via: string;
}

export interface FoodSource {
  label: string;
  url: string;
}

export interface Food {
  id: string;
  nameMs: string;
  nameEn: string;
  descMs: string;
  descEn: string;
  state: RegionKey;
  states: StateKey[];
  category: Category;
  priceMin: number;
  priceMax: number;
  /** Estimated meal periods when this dish is commonly eaten. */
  meals: Meal[];
  /** Weather conditions this dish suits (recommendation guidance, not science). */
  weather: WeatherKind[];
  moods: Mood[];
  /** Ingredient/preparation guidance, never dietary or halal certification. */
  dietary: DietaryTag[];
  /** Broad cuisine family for discovery. Existing Malaysian dishes default to `malaysia`. */
  cuisine: Cuisine;
  /** Dish-level ingredient guidance — separate from establishment claims and certification. */
  halalGuidance: HalalGuidance;
  community: string[];
  spice: number;
  warmth: number;
  image: string;
  imageAlt: string;
  imageCredit: ImageCredit;
  sources: FoodSource[];
}

export type ModeId = 'pokai' | 'student' | 'baru-gaji' | 'hujan' | 'diet-esok' | 'cuaca';

export interface DietFilters {
  vegetarian: boolean;
  vegan: boolean;
  noPork: boolean;
  noBeef: boolean;
  noSeafood: boolean;
}

export interface RecommendationFilters {
  mode: ModeId | null;
  budgetMax: number | null;
  /** Optional lower budget bound used by homepage budget bands (overlap check against priceMax). */
  budgetMin: number | null;
  meal: Meal | null;
  state: StateKey | null;
  mood: Mood | null;
  category: Category | null;
  diet: DietFilters;
  /** Current/selected weather. Used by Mode Cuaca and as a scoring boost everywhere. */
  weather: WeatherKind | null;
  /** Onboarding dietary preference. Hard constraint for dish and place recommendations. */
  dietaryPreference: DietaryPreference;
  /** Only when the user explicitly opts in to community-reported (OSM) halal tags. */
  allowReportedHalal: boolean;
  /** Optional cuisine family discovery filter. */
  cuisine: Cuisine | null;
}

export interface SavedEstablishment {
  id: string;
  name: string;
  brand?: string;
  kind: string;
  cuisine?: string;
  lat: number;
  lon: number;
  dietaryStatus: EstablishmentDietaryStatus;
  cuisineLabel?: string;
  savedAt: number;
}

export interface Recommendation {
  food: Food;
  score: number;
  reasons: string[];
}

export type Theme = 'light' | 'dark';
