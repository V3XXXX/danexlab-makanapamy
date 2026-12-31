import type { DietFilters, Food, ModeId, Recommendation, RecommendationFilters } from '@/types';
import { dishAllowedByPreference } from './halal';

export const EMPTY_DIET: DietFilters = {
  vegetarian: false,
  vegan: false,
  noPork: false,
  noBeef: false,
  noSeafood: false,
};

export const DEFAULT_FILTERS: RecommendationFilters = {
  mode: null,
  budgetMax: null,
  budgetMin: null,
  meal: null,
  state: null,
  mood: null,
  category: null,
  diet: EMPTY_DIET,
  weather: null,
  dietaryPreference: 'all',
  allowReportedHalal: false,
  cuisine: null,
};

export const MODE_BUDGET_CAPS: Partial<Record<ModeId, number>> = {
  pokai: 6,
  student: 10,
};

const LIGHT_TREAT_EXCLUDED_CATEGORIES = new Set(['snek', 'kuih', 'pencuci_mulut', 'minuman']);
const DRINK_CATEGORY = 'minuman';

/** FNV-1a 32-bit string hash — deterministic seeds for tests and roulette reels. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Small fast seeded PRNG. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function effectiveBudget(filters: RecommendationFilters): number | null {
  if (filters.mode && filters.mode in MODE_BUDGET_CAPS) {
    const cap = MODE_BUDGET_CAPS[filters.mode] ?? null;
    if (cap == null) return filters.budgetMax;
    return filters.budgetMax == null ? cap : Math.min(cap, filters.budgetMax);
  }
  return filters.budgetMax;
}

/** “Lighter” is a playful, non-medical signal: herby/light dishes that are not deep-fried or alcoholic. */
export function isLightChoice(food: Food): boolean {
  const lightMood = food.moods.includes('sihat') || food.moods.includes('ringan');
  return lightMood && !food.dietary.includes('fried') && !food.dietary.includes('contains-alcohol');
}

export function passesDiet(food: Food, diet: DietFilters): boolean {
  if (diet.vegetarian && !food.dietary.includes('vegetarian-friendly') && !food.dietary.includes('vegan-friendly')) return false;
  if (diet.vegan && !food.dietary.includes('vegan-friendly')) return false;
  if (diet.noPork && (food.dietary.includes('contains-pork') || food.dietary.includes('contains-wild-boar'))) return false;
  if (diet.noBeef && food.dietary.includes('contains-beef')) return false;
  if (diet.noSeafood && food.dietary.includes('contains-seafood')) return false;
  return true;
}

export function hasDietFilters(diet: DietFilters): boolean {
  return diet.vegetarian || diet.vegan || diet.noPork || diet.noBeef || diet.noSeafood;
}

/**
 * Hard constraints. A food must pass every active constraint; the UI never silently drops one.
 * Pure drinks are not recommended as a meal unless the user explicitly filters for drinks.
 */
export function isEligible(food: Food, filters: RecommendationFilters): boolean {
  const { mode } = filters;

  if (food.category === DRINK_CATEGORY && filters.category !== DRINK_CATEGORY) return false;
  if (filters.category && food.category !== filters.category) return false;
  if (filters.cuisine && food.cuisine !== filters.cuisine) return false;
  // Mandatory dietary preference is a hard filter; never relaxed to increase result count.
  if (!dishAllowedByPreference(food, filters.dietaryPreference)) return false;
  if (filters.meal && !food.meals.includes(filters.meal)) return false;
  if (filters.state && food.state !== filters.state && !food.states.includes(filters.state)) return false;
  if (filters.mood && !food.moods.includes(filters.mood)) return false;
  if (!passesDiet(food, filters.diet)) return false;

  const cap = effectiveBudget(filters);
  if (cap != null && food.priceMin > cap) return false;
  if (filters.budgetMin != null && food.priceMax < filters.budgetMin) return false;

  if (mode === 'pokai' || mode === 'student') {
    if (food.dietary.includes('contains-alcohol')) return false;
  }
  if (mode === 'baru-gaji') {
    if (food.priceMax < 15) return false;
    if (!filters.category && LIGHT_TREAT_EXCLUDED_CATEGORIES.has(food.category)) return false;
  }
  if (mode === 'hujan' && !food.weather.includes('hujan')) return false;
  if (mode === 'diet-esok' && !isLightChoice(food)) return false;
  if (mode === 'cuaca' && filters.weather && !food.weather.includes(filters.weather)) return false;

  return true;
}

/** Deterministic, explainable score. Rules only — no AI, no randomness unless a seed is supplied. */
export function scoreFood(food: Food, filters: RecommendationFilters, seed = 'makanapamy'): number {
  let score = 50;
  const { mode, weather } = filters;
  const cap = effectiveBudget(filters);

  if (cap != null) {
    if (food.priceMax <= cap) score += 22;
    else score += 6;
  }
  if (filters.budgetMin != null) {
    score += food.priceMin >= filters.budgetMin ? 10 : 2;
  }

  if (mode === 'pokai') {
    if (food.priceMax <= 6) score += 18;
    if (food.priceMin <= 4) score += 8;
    if (food.moods.includes('berat')) score += 6;
  } else if (mode === 'student') {
    if (food.priceMax <= 10) score += 14;
    if (food.priceMin <= 5) score += 6;
    if (food.moods.includes('berat')) score += 10;
  } else if (mode === 'baru-gaji') {
    score += 30 + Math.min(20, food.priceMin);
    if (food.moods.includes('berat')) score += 8;
    if (food.moods.includes('tradisional')) score += 4;
  } else if (mode === 'hujan') {
    if (food.moods.includes('berkuah') || food.dietary.includes('soup')) score += 18;
    score += food.warmth * 4;
  } else if (mode === 'diet-esok') {
    if (food.dietary.includes('vegetarian-friendly') || food.dietary.includes('vegan-friendly')) score += 12;
    if (food.dietary.includes('soup') || food.moods.includes('sihat')) score += 8;
    if (!food.dietary.includes('fried')) score += 6;
  } else if (mode === 'cuaca' && weather) {
    score += 12;
  }

  if (filters.meal && food.meals.includes(filters.meal)) score += 15;
  if (filters.state && (food.state === filters.state || food.states.includes(filters.state))) {
    score += 10;
    if (food.state === filters.state) score += 4;
  }
  if (filters.mood && food.moods.includes(filters.mood)) score += 18;
  if (filters.category && food.category === filters.category) score += 14;
  if (filters.cuisine && food.cuisine === filters.cuisine) score += 18;
  if (hasDietFilters(filters.diet)) score += 8;
  if (filters.dietaryPreference === 'halal') {
    if (food.dietary.includes('vegetarian-friendly') || food.dietary.includes('vegan-friendly')) score += 2;
  }

  if (weather && food.weather.includes(weather)) {
    score += 12;
    if (weather === 'hujan') {
      if (food.moods.includes('berkuah') || food.dietary.includes('soup')) score += 12;
      score += food.warmth * 3;
    } else if (weather === 'panas') {
      if (food.dietary.includes('cooling') || food.moods.includes('ringan') || food.moods.includes('sihat')) score += 10;
    } else if (weather === 'sejuk') {
      score += food.warmth * 3;
    }
  }

  // Small deterministic jitter keeps ties interesting while preserving reproducible seeds.
  const jitter = (hashString(`${seed}:${food.id}`) % 1000) / 1000 * 4;
  return Math.round((score + jitter) * 100) / 100;
}

/** Ordered reasons for UI copy keys (see lib/i18n.ts). */
export function explainReasons(food: Food, filters: RecommendationFilters): string[] {
  const reasons: string[] = [];
  const modeReason: Partial<Record<ModeId, string>> = {
    pokai: 'modePokai',
    student: 'modeStudent',
    'baru-gaji': 'modeBaruGaji',
    hujan: 'modeHujan',
    'diet-esok': 'modeDiet',
    cuaca: 'modeCuaca',
  };
  if (filters.mode) reasons.push(modeReason[filters.mode] ?? 'modeGeneric');

  const cap = effectiveBudget(filters);
  if (
    cap != null
    && food.priceMax <= cap
    && (filters.budgetMin == null || food.priceMin >= filters.budgetMin)
  ) reasons.push('budgetFit');
  if (filters.meal && food.meals.includes(filters.meal)) reasons.push('mealMatch');
  if (filters.state && (food.state === filters.state || food.states.includes(filters.state))) reasons.push('stateMatch');
  if (filters.mood && food.moods.includes(filters.mood)) reasons.push('moodMatch');
  if (filters.category && food.category === filters.category) reasons.push('categoryMatch');
  if (filters.cuisine && food.cuisine === filters.cuisine) reasons.push('cuisineMatch');
  if (filters.dietaryPreference === 'halal') reasons.push('halalPreference');
  if (filters.dietaryPreference === 'non_halal') reasons.push('nonHalalPreference');
  if (hasDietFilters(filters.diet) && passesDiet(food, filters.diet)) reasons.push('dietMatch');
  if (filters.weather && food.weather.includes(filters.weather)) reasons.push('weatherMatch');
  if (reasons.length === 0) reasons.push('balancedPick');
  return [...new Set(reasons)].slice(0, 4);
}

export function eligibleFoods(foods: Food[], filters: RecommendationFilters): Food[] {
  return foods.filter((food) => isEligible(food, filters));
}

export function rankRecommendations(foods: Food[], filters: RecommendationFilters, seed = 'makanapamy'): Recommendation[] {
  return foods
    .filter((food) => isEligible(food, filters))
    .map((food) => ({ food, score: scoreFood(food, filters, seed), reasons: explainReasons(food, filters) }))
    .sort((a, b) => b.score - a.score || a.food.id.localeCompare(b.food.id));
}

export interface PickResult {
  choice: Recommendation;
  ranked: Recommendation[];
  /** Number of top-scoring candidates the seeded pick chose from. */
  poolSize: number;
  totalEligible: number;
}

/**
 * Random-feeling but deterministic pick: take the top-scoring window, then choose inside it
 * with a seeded RNG. Close scores (within 12 points) are all considered “good enough”.
 */
export function pickRecommendation(
  foods: Food[],
  filters: RecommendationFilters,
  seed: string,
  excludeId?: string | null,
): PickResult | null {
  const ranked = rankRecommendations(foods, filters, seed);
  if (ranked.length === 0) return null;
  const topScore = ranked[0]?.score ?? 0;
  let window = ranked.filter((item) => item.score >= topScore - 12).slice(0, 8);
  if (excludeId && window.length > 1) {
    const withoutExcluded = window.filter((item) => item.food.id !== excludeId);
    if (withoutExcluded.length > 0) window = withoutExcluded;
  }
  const rng = mulberry32(hashString(`${seed}:window`));
  const index = Math.min(window.length - 1, Math.floor(rng() * window.length));
  const choice = window[index] ?? ranked[0];
  if (!choice) return null;
  return { choice, ranked, poolSize: window.length, totalEligible: ranked.length };
}

/** Builds a roulette reel with distinct eligible dishes; the winner is always the final tile. */
export function buildRouletteReel(
  foods: Food[],
  filters: RecommendationFilters,
  seed: string,
  winner: Food,
  length = 12,
): Food[] {
  const eligible = foods.filter((food) => isEligible(food, filters) && food.id !== winner.id);
  const rng = mulberry32(hashString(`${seed}:reel`));
  // Fisher–Yates with our seeded RNG.
  for (let i = eligible.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = eligible[i];
    const b = eligible[j];
    if (a && b) {
      eligible[i] = b;
      eligible[j] = a;
    }
  }
  const picks = eligible.slice(0, Math.max(0, length - 1));
  // Avoid awkward repetition when the eligible pool is tiny by repeating deterministically.
  while (picks.length < length - 1) {
    const filler = eligible[picks.length % Math.max(1, eligible.length)];
    if (!filler) break;
    picks.push(filler);
  }
  return [...picks, winner];
}

export interface Relaxation {
  key: string;
  filters: RecommendationFilters;
}

/** One-tap relaxations for an empty result. Removing a mode keeps explicit base filters. */
export function getRelaxations(filters: RecommendationFilters): Relaxation[] {
  const out: Relaxation[] = [];
  if (filters.mode) out.push({ key: 'mode', filters: { ...filters, mode: null } });
  if (filters.budgetMin != null || (filters.budgetMax != null && !(filters.mode && filters.mode in MODE_BUDGET_CAPS))) {
    out.push({ key: 'budget', filters: { ...filters, budgetMax: null, budgetMin: null } });
  }
  if (filters.meal) out.push({ key: 'meal', filters: { ...filters, meal: null } });
  if (filters.state) out.push({ key: 'state', filters: { ...filters, state: null } });
  if (filters.mood) out.push({ key: 'mood', filters: { ...filters, mood: null } });
  if (filters.category) out.push({ key: 'category', filters: { ...filters, category: null } });
  if (filters.cuisine) out.push({ key: 'cuisine', filters: { ...filters, cuisine: null } });
  if (hasDietFilters(filters.diet)) out.push({ key: 'diet', filters: { ...filters, diet: EMPTY_DIET } });
  // Dietary preference (halal/non-halal) is intentionally NOT relaxable here; the UI asks the
  // user to change it in settings/dietary control with explicit understanding.
  return out;
}

/** Active hard-constraint keys for chips / tests. */
export function activeFilterKeys(filters: RecommendationFilters): string[] {
  const keys: string[] = [];
  if (filters.mode) keys.push('mode');
  if (filters.budgetMax != null || filters.budgetMin != null) keys.push('budget');
  if (filters.meal) keys.push('meal');
  if (filters.state) keys.push('state');
  if (filters.mood) keys.push('mood');
  if (filters.category) keys.push('category');
  if (filters.cuisine) keys.push('cuisine');
  if (filters.diet.vegetarian) keys.push('vegetarian');
  if (filters.diet.vegan) keys.push('vegan');
  if (filters.diet.noPork) keys.push('noPork');
  if (filters.diet.noBeef) keys.push('noBeef');
  if (filters.diet.noSeafood) keys.push('noSeafood');
  return keys;
}

export function countActiveFilters(filters: RecommendationFilters): number {
  return activeFilterKeys(filters).length;
}
