import { describe, expect, it } from 'vitest';
import type { Food } from '@/types';
import { FOOD_COUNT, FOODS } from '@/data/foods';
import { MODE_KEYS } from '@/data/meta';
import {
  activeFilterKeys,
  buildRouletteReel,
  countActiveFilters,
  DEFAULT_FILTERS,
  effectiveBudget,
  eligibleFoods,
  EMPTY_DIET,
  explainReasons,
  getRelaxations,
  hashString,
  isEligible,
  isLightChoice,
  MODE_BUDGET_CAPS,
  mulberry32,
  passesDiet,
  pickRecommendation,
  rankRecommendations,
  scoreFood,
} from '@/lib/recommend';
import type { RecommendationFilters } from '@/types';

function food(overrides: Partial<Food> = {}): Food {
  return {
    id: 'test-dish',
    nameMs: 'Hidangan Ujian',
    nameEn: 'Test Dish',
    descMs: 'Penerangan ujian yang cukup panjang untuk katalog.',
    descEn: 'A test description long enough for the catalogue.',
    state: 'selangor',
    states: ['selangor'],
    category: 'nasi',
    cuisine: 'malaysia',
    halalGuidance: 'no_non_halal_ingredients',
    priceMin: 5,
    priceMax: 9,
    meals: ['tengah_hari', 'malam'],
    weather: ['panas'],
    moods: ['tradisional'],
    dietary: [],
    community: ['Melayu'],
    spice: 1,
    warmth: 1,
    image: 'food/fallback.svg',
    imageAlt: 'Test dish illustration',
    imageCredit: { author: 'DanexLab', license: 'MIT', licenseUrl: '', sourceUrl: 'food/fallback.svg', via: 'DanexLab' },
    sources: [{ label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Test' }],
    ...overrides,
  };
}

function filters(overrides: Partial<RecommendationFilters> = {}): RecommendationFilters {
  return { ...DEFAULT_FILTERS, diet: { ...EMPTY_DIET }, ...overrides };
}

describe('catalogue integrity', () => {
  it('ships at least 100 dishes with unique ids', () => {
    expect(FOOD_COUNT).toBeGreaterThanOrEqual(100);
    expect(new Set(FOODS.map((item) => item.id)).size).toBe(FOOD_COUNT);
  });

  it('covers every mode and never invents an unknown mode', () => {
    expect(MODE_KEYS).toEqual(['pokai', 'student', 'baru-gaji', 'hujan', 'diet-esok', 'cuaca']);
    expect(Object.keys(MODE_BUDGET_CAPS).sort()).toEqual(['pokai', 'student']);
  });
});

describe('deterministic randomness', () => {
  it('hashString is stable and varies with input', () => {
    expect(hashString('makanapamy')).toBe(hashString('makanapamy'));
    expect(hashString('a')).not.toBe(hashString('b'));
    expect(hashString('')).toBe(0x811c9dc5);
  });

  it('mulberry32 returns reproducible floats in [0, 1)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const values = Array.from({ length: 20 }, () => a());
    expect(Array.from({ length: 20 }, () => b())).toEqual(values);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(new Set(values).size).toBeGreaterThan(1);
  });
});

describe('effectiveBudget and mode caps', () => {
  it('uses the tighter of mode cap and explicit budget', () => {
    expect(effectiveBudget(filters())).toBeNull();
    expect(effectiveBudget(filters({ budgetMax: 20 }))).toBe(20);
    expect(effectiveBudget(filters({ mode: 'pokai' }))).toBe(6);
    expect(effectiveBudget(filters({ mode: 'pokai', budgetMax: 10 }))).toBe(6);
    expect(effectiveBudget(filters({ mode: 'pokai', budgetMax: 4 }))).toBe(4);
    expect(effectiveBudget(filters({ mode: 'student' }))).toBe(10);
    expect(effectiveBudget(filters({ mode: 'student', budgetMax: 15 }))).toBe(10);
    expect(effectiveBudget(filters({ mode: 'baru-gaji' }))).toBeNull();
  });
});

describe('dietary guidance filters', () => {
  it('vegetarian accepts vegetarian-friendly or vegan-friendly', () => {
    const vegetarian = { ...EMPTY_DIET, vegetarian: true };
    expect(passesDiet(food({ dietary: ['vegetarian-friendly'] }), vegetarian)).toBe(true);
    expect(passesDiet(food({ dietary: ['vegan-friendly'] }), vegetarian)).toBe(true);
    expect(passesDiet(food({ dietary: [] }), vegetarian)).toBe(false);
  });

  it('vegan requires vegan-friendly', () => {
    const vegan = { ...EMPTY_DIET, vegan: true };
    expect(passesDiet(food({ dietary: ['vegan-friendly'] }), vegan)).toBe(true);
    expect(passesDiet(food({ dietary: ['vegetarian-friendly'] }), vegan)).toBe(false);
  });

  it('noPork also excludes wild boar; noBeef and noSeafood exclude their tags', () => {
    expect(passesDiet(food({ dietary: ['contains-pork'] }), { ...EMPTY_DIET, noPork: true })).toBe(false);
    expect(passesDiet(food({ dietary: ['contains-wild-boar'] }), { ...EMPTY_DIET, noPork: true })).toBe(false);
    expect(passesDiet(food({ dietary: ['contains-beef'] }), { ...EMPTY_DIET, noBeef: true })).toBe(false);
    expect(passesDiet(food({ dietary: ['contains-seafood'] }), { ...EMPTY_DIET, noSeafood: true })).toBe(false);
    expect(passesDiet(food({ dietary: ['contains-egg', 'spicy'] }), { ...EMPTY_DIET, noPork: true, noBeef: true, noSeafood: true })).toBe(true);
  });
});

describe('hard constraints in isEligible', () => {
  const plainDrink = food({ id: 'drink', category: 'minuman', priceMin: 2, priceMax: 4, meals: ['sarapan', 'snek'] });

  it('excludes drinks unless the category filter is minuman', () => {
    expect(isEligible(plainDrink, filters())).toBe(false);
    expect(isEligible(plainDrink, filters({ meal: 'sarapan' }))).toBe(false);
    expect(isEligible(plainDrink, filters({ category: 'minuman' }))).toBe(true);
  });

  it('applies meal, state (including regional associations), mood and category', () => {
    const dish = food({ state: 'johor', states: ['johor', 'melaka'], meals: ['sarapan'], moods: ['pedas'], category: 'mi' });
    expect(isEligible(dish, filters({ meal: 'sarapan' }))).toBe(true);
    expect(isEligible(dish, filters({ meal: 'malam' }))).toBe(false);
    expect(isEligible(dish, filters({ state: 'johor' }))).toBe(true);
    expect(isEligible(dish, filters({ state: 'melaka' }))).toBe(true);
    expect(isEligible(dish, filters({ state: 'sabah' }))).toBe(false);
    expect(isEligible(dish, filters({ mood: 'pedas' }))).toBe(true);
    expect(isEligible(dish, filters({ mood: 'manis' }))).toBe(false);
    expect(isEligible(dish, filters({ category: 'mi' }))).toBe(true);
    expect(isEligible(dish, filters({ category: 'nasi' }))).toBe(false);
  });

  it('enforces budget on the minimum estimated price', () => {
    const cheap = food({ priceMin: 4, priceMax: 12 });
    expect(isEligible(cheap, filters({ budgetMax: 4 }))).toBe(true);
    expect(isEligible(cheap, filters({ budgetMax: 3 }))).toBe(false);
  });

  it('pokai and student exclude alcohol and cap the budget', () => {
    const alcohol = food({ priceMin: 4, priceMax: 6, dietary: ['contains-alcohol'] });
    expect(isEligible(alcohol, filters({ mode: 'pokai' }))).toBe(false);
    expect(isEligible(alcohol, filters({ mode: 'student' }))).toBe(false);
    expect(isEligible(alcohol, filters())).toBe(true);
    expect(isEligible(food({ priceMin: 7, priceMax: 9 }), filters({ mode: 'pokai' }))).toBe(false);
    expect(isEligible(food({ priceMin: 7, priceMax: 9 }), filters({ mode: 'student' }))).toBe(true);
    expect(isEligible(food({ priceMin: 11, priceMax: 14 }), filters({ mode: 'student' }))).toBe(false);
  });

  it('baru-gaji requires priceMax >= 15 and excludes light treats unless a category is chosen', () => {
    const modest = food({ priceMin: 8, priceMax: 12 });
    const treat = food({ category: 'kuih', priceMin: 15, priceMax: 20 });
    const feast = food({ category: 'lauk', priceMin: 15, priceMax: 28 });
    const mode = filters({ mode: 'baru-gaji' });
    expect(isEligible(modest, mode)).toBe(false);
    expect(isEligible(treat, mode)).toBe(false);
    expect(isEligible(feast, mode)).toBe(true);
    expect(isEligible(treat, { ...mode, category: 'kuih' })).toBe(true);
  });

  it('hujan requires rainy-weather suitability, diet-esok requires a light choice', () => {
    const rainy = food({ weather: ['hujan'], moods: ['berkuah'], dietary: ['soup'] });
    const hot = food({ weather: ['panas'], moods: ['sihat'], dietary: ['vegetarian-friendly'] });
    expect(isEligible(rainy, filters({ mode: 'hujan' }))).toBe(true);
    expect(isEligible(hot, filters({ mode: 'hujan' }))).toBe(false);
    expect(isEligible(hot, filters({ mode: 'diet-esok' }))).toBe(true);
    expect(isEligible(rainy, filters({ mode: 'diet-esok' }))).toBe(false);
    expect(isEligible(food({ weather: ['hujan'], moods: ['ringan'], dietary: ['fried'] }), filters({ mode: 'diet-esok' }))).toBe(false);
    expect(isEligible(food({ weather: ['hujan'], moods: ['sihat'], dietary: ['contains-alcohol'] }), filters({ mode: 'diet-esok' }))).toBe(false);
  });

  it('cuaca only restricts by weather when a weather kind is selected', () => {
    const hot = food({ weather: ['panas'] });
    const rainy = food({ weather: ['hujan'] });
    expect(isEligible(hot, filters({ mode: 'cuaca' }))).toBe(true);
    expect(isEligible(hot, filters({ mode: 'cuaca', weather: 'hujan' }))).toBe(false);
    expect(isEligible(rainy, filters({ mode: 'cuaca', weather: 'hujan' }))).toBe(true);
    expect(isEligible(rainy, filters({ mode: 'cuaca', weather: 'panas' }))).toBe(false);
  });

  it('isLightChoice is a playful signal, not a medical claim', () => {
    expect(isLightChoice(food({ moods: ['sihat'] }))).toBe(true);
    expect(isLightChoice(food({ moods: ['ringan'], dietary: ['fried'] }))).toBe(false);
    expect(isLightChoice(food({ moods: ['sihat'], dietary: ['contains-alcohol'] }))).toBe(false);
    expect(isLightChoice(food({ moods: ['berat'] }))).toBe(false);
  });
});

describe('scoring and ranking', () => {
  it('is deterministic for a seed and returns descending scores', () => {
    const testFilters = filters({ mode: 'hujan', weather: 'hujan' });
    const ranked = rankRecommendations(FOODS, testFilters, 'stable-seed');
    expect(ranked.length).toBeGreaterThan(20);
    expect(ranked.map((item) => item.score)).toEqual([...ranked.map((item) => item.score)].sort((a, b) => b - a));
    expect(rankRecommendations(FOODS, testFilters, 'stable-seed')).toEqual(ranked);
    for (const item of ranked) expect(isEligible(item.food, testFilters)).toBe(true);
  });

  it('awards explainable reasons for the filters that matched', () => {
    const dish = food({ state: 'selangor', meals: ['malam'], moods: ['pedas'], weather: ['hujan'] });
    const reasons = explainReasons(dish, filters({ mode: 'hujan', state: 'selangor', meal: 'malam', mood: 'pedas', weather: 'hujan' }));
    expect(reasons).toContain('modeHujan');
    expect(reasons).toContain('stateMatch');
    expect(reasons).toContain('mealMatch');
    expect(reasons).toContain('moodMatch');
    expect(reasons.length).toBeLessThanOrEqual(4);
    expect(explainReasons(dish, filters())).toEqual(['balancedPick']);
  });

  it('scores matching weather and filters higher than mismatches', () => {
    const rainy = food({ id: 'rainy', weather: ['hujan'], moods: ['berkuah'], dietary: ['soup'], warmth: 3 });
    const hot = food({ id: 'hot', weather: ['panas'], moods: ['ringan'], warmth: 0 });
    const testFilters = filters({ mode: 'hujan', weather: 'hujan' });
    expect(scoreFood(rainy, testFilters, 'seed')).toBeGreaterThan(scoreFood(hot, testFilters, 'seed'));
    expect(scoreFood(rainy, testFilters, 'seed')).toBe(scoreFood(rainy, testFilters, 'seed'));
  });

  it('eligibleFoods keeps only eligible dishes', () => {
    const list = eligibleFoods(FOODS, filters({ mode: 'student', budgetMax: 5 }));
    expect(list.length).toBeGreaterThan(0);
    for (const item of list) {
      expect(item.category).not.toBe('minuman');
      expect(item.priceMin).toBeLessThanOrEqual(5);
    }
  });
});

describe('pickRecommendation', () => {
  it('returns a deterministic eligible pick for every mode', () => {
    for (const mode of MODE_KEYS) {
      const testFilters = filters({ mode, weather: mode === 'cuaca' ? 'hujan' : null });
      const first = pickRecommendation(FOODS, testFilters, `seed-${mode}`);
      const second = pickRecommendation(FOODS, testFilters, `seed-${mode}`);
      expect(first).not.toBeNull();
      expect(first?.choice.food.id).toBe(second?.choice.food.id);
      expect(isEligible(first!.choice.food, testFilters)).toBe(true);
      expect(first!.totalEligible).toBeGreaterThan(0);
      expect(first!.poolSize).toBeGreaterThanOrEqual(1);
      expect(first!.poolSize).toBeLessThanOrEqual(8);
    }
  });

  it('never exceeds the pokai cap of RM6 or student cap of RM10 in real data', () => {
    const pokai = pickRecommendation(FOODS, filters({ mode: 'pokai' }), 'cap-pokai');
    expect(pokai!.choice.food.priceMin).toBeLessThanOrEqual(6);
    expect(pokai!.choice.food.dietary).not.toContain('contains-alcohol');
    const student = pickRecommendation(FOODS, filters({ mode: 'student' }), 'cap-student');
    expect(student!.choice.food.priceMin).toBeLessThanOrEqual(10);
    expect(student!.choice.food.dietary).not.toContain('contains-alcohol');
    for (const item of student!.ranked) expect(item.food.priceMin).toBeLessThanOrEqual(10);
  });

  it('avoids the excluded dish when the top window has alternatives', () => {
    const first = pickRecommendation(FOODS, filters(), 'exclude-seed');
    expect(first).not.toBeNull();
    expect(first!.poolSize).toBeGreaterThan(1);
    const next = pickRecommendation(FOODS, filters(), 'exclude-seed', first!.choice.food.id);
    expect(next).not.toBeNull();
    expect(next!.choice.food.id).not.toBe(first!.choice.food.id);
    const ranked = rankRecommendations(FOODS, filters(), 'exclude-seed');
    expect(next!.totalEligible).toBe(ranked.length);
  });

  it('returns null when nothing is eligible', () => {
    const impossible = filters({ category: 'minuman', state: 'perlis', meal: 'lewat_malam' });
    expect(eligibleFoods(FOODS, impossible)).toHaveLength(0);
    expect(pickRecommendation(FOODS, impossible, 'none')).toBeNull();
    expect(pickRecommendation([food()], filters({ category: 'minuman' }), 'none')).toBeNull();
  });

  it('filters diet combinations consistently on the real catalogue', () => {
    const noPorkNoSeafood = filters({ diet: { ...EMPTY_DIET, noPork: true, noSeafood: true }, mode: 'student' });
    const result = pickRecommendation(FOODS, noPorkNoSeafood, 'diet-seed');
    expect(result).not.toBeNull();
    for (const { food: item } of result!.ranked) {
      expect(item.dietary).not.toContain('contains-pork');
      expect(item.dietary).not.toContain('contains-wild-boar');
      expect(item.dietary).not.toContain('contains-seafood');
      expect(item.priceMin).toBeLessThanOrEqual(10);
    }
  });
});

describe('roulette reel', () => {
  it('ends on the winner, contains only eligible distinct dishes, and is deterministic', () => {
    const testFilters = filters({ mode: 'student' });
    const pick = pickRecommendation(FOODS, testFilters, 'reel-seed');
    expect(pick).not.toBeNull();
    const winner = pick!.choice.food;
    const reel = buildRouletteReel(FOODS, testFilters, 'reel-seed', winner, 12);
    expect(reel).toHaveLength(12);
    expect(reel.at(-1)?.id).toBe(winner.id);
    for (const tile of reel) expect(isEligible(tile, testFilters)).toBe(true);
    for (const tile of reel.slice(0, -1)) expect(tile.id).not.toBe(winner.id);
    expect(new Set(reel.map((tile) => tile.id)).size).toBe(reel.length);
    expect(buildRouletteReel(FOODS, testFilters, 'reel-seed', winner, 12).map((tile) => tile.id)).toEqual(reel.map((tile) => tile.id));
  });

  it('handles a tiny pool without throwing', () => {
    const winner = food({ id: 'winner' });
    const other = food({ id: 'other' });
    const reel = buildRouletteReel([winner, other], filters(), 'tiny', winner, 5);
    expect(reel).toHaveLength(5);
    expect(reel.at(-1)?.id).toBe('winner');
    expect(reel.slice(0, 4).every((tile) => tile.id === 'other')).toBe(true);
  });
});

describe('relaxations and active filters', () => {
  it('offers one-tap relaxations in a stable order and removes only one constraint', () => {
    const complex = filters({
      mode: 'pokai',
      budgetMax: 5,
      meal: 'sarapan',
      state: 'perlis',
      mood: 'pedas',
      category: 'nasi',
      diet: { ...EMPTY_DIET, noPork: true },
    });
    const relaxations = getRelaxations(complex);
    expect(relaxations.map((item) => item.key)).toEqual(['mode', 'meal', 'state', 'mood', 'category', 'diet']);
    expect(relaxations.find((item) => item.key === 'mode')?.filters.mode).toBeNull();
    expect(relaxations.find((item) => item.key === 'mode')?.filters.meal).toBe('sarapan');
    expect(relaxations.find((item) => item.key === 'diet')?.filters.diet).toEqual(EMPTY_DIET);
    // Budget has no separate relaxation when a budget mode already owns the cap.
    expect(relaxations.some((item) => item.key === 'budget')).toBe(false);
    expect(getRelaxations(filters({ budgetMax: 8 })).map((item) => item.key)).toEqual(['budget']);
    expect(getRelaxations(filters())).toEqual([]);
  });

  it('counts every active hard constraint', () => {
    expect(countActiveFilters(filters())).toBe(0);
    const active = filters({
      mode: 'hujan',
      budgetMax: 10,
      meal: 'malam',
      state: 'sabah',
      mood: 'berkuah',
      category: 'mi',
      diet: { ...EMPTY_DIET, vegetarian: true, noBeef: true },
    });
    expect(activeFilterKeys(active)).toEqual(['mode', 'budget', 'meal', 'state', 'mood', 'category', 'vegetarian', 'noBeef']);
    expect(countActiveFilters(active)).toBe(8);
  });
});
