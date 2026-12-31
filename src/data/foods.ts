import rawFoods from './foods.json';
import { FALLBACK_IMAGE, REGION_KEYS, CATEGORY_KEYS, DIETARY_TAGS, MEAL_KEYS, MOOD_KEYS, STATE_KEYS, WEATHER_KEYS } from './meta';
import type { Category, DietaryTag, Food, Meal, Mood, RegionKey, StateKey, WeatherKind } from '@/types';

// foods.json is generated and validated by npm run audit:data. Cast once at this typed boundary.
export const FOODS: Food[] = rawFoods as Food[];

export const FOOD_BY_ID: ReadonlyMap<string, Food> = new Map(FOODS.map((food) => [food.id, food]));

export function getFood(id: string): Food | undefined {
  return FOOD_BY_ID.get(id);
}

export function isFallbackImage(food: Food): boolean {
  return food.image === FALLBACK_IMAGE;
}

export const FOOD_COUNT = FOODS.length;

export const FOODS_BY_REGION: Readonly<Record<RegionKey, Food[]>> = REGION_KEYS.reduce(
  (acc, region) => {
    acc[region] = FOODS.filter((food) => food.state === region || food.states.includes(region as StateKey));
    return acc;
  },
  {} as Record<RegionKey, Food[]>,
);

/** Dishes whose primary association is the given state (excludes nationwide staples). */
export function primaryDishesForState(state: StateKey): Food[] {
  return FOODS.filter((food) => food.state === state);
}

export const DATASET_STATS = {
  total: FOODS.length,
  withPhotos: FOODS.filter((food) => !isFallbackImage(food)).length,
  fallback: FOODS.filter((food) => isFallbackImage(food)).length,
  statesRepresented: STATE_KEYS.filter((state) => FOODS.some((food) => food.state === state)).length,
  categories: CATEGORY_KEYS.length,
  communities: [...new Set(FOODS.flatMap((food) => food.community))],
};

// Compile-time guards that the static key lists cover the union types.
const _checkRegion: readonly RegionKey[] = REGION_KEYS;
const _checkCategory: readonly Category[] = CATEGORY_KEYS;
const _checkMeal: readonly Meal[] = MEAL_KEYS;
const _checkMood: readonly Mood[] = MOOD_KEYS;
const _checkWeather: readonly WeatherKind[] = WEATHER_KEYS;
const _checkDietary: readonly DietaryTag[] = DIETARY_TAGS;
void [_checkRegion, _checkCategory, _checkMeal, _checkMood, _checkWeather, _checkDietary];
