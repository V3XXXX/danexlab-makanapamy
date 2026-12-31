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
  meal: Meal | null;
  state: StateKey | null;
  mood: Mood | null;
  category: Category | null;
  diet: DietFilters;
  /** Current/selected weather. Used by Mode Cuaca and as a scoring boost everywhere. */
  weather: WeatherKind | null;
}

export interface Recommendation {
  food: Food;
  score: number;
  reasons: string[];
}

export type Theme = 'light' | 'dark';
