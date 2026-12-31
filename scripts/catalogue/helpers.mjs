// Shared helpers for the curated MakanApaMY catalogue source fragments.
export const STATES = [
  'johor', 'kedah', 'kelantan', 'melaka', 'negeri_sembilan', 'pahang', 'perak', 'perlis',
  'pulau_pinang', 'sabah', 'sarawak', 'selangor', 'terengganu', 'kuala_lumpur', 'labuan', 'putrajaya',
];

const MEALS = new Set(['sarapan', 'tengah_hari', 'malam', 'snek', 'lewat_malam']);
const WEATHER = new Set(['hujan', 'panas', 'sejuk']);
const MOODS = new Set(['pedas', 'berkuah', 'rangup', 'manis', 'sihat', 'berat', 'ringan', 'tradisional']);
const DIETARY = new Set([
  'vegetarian-friendly', 'vegan-friendly', 'contains-pork', 'contains-wild-boar', 'contains-beef',
  'contains-seafood', 'contains-egg', 'contains-dairy', 'contains-gluten', 'contains-alcohol',
  'spicy', 'fried', 'grilled', 'soup', 'cooling',
]);

const w = (s) => s.split(/\s+/).filter(Boolean);
const uniq = (list) => [...new Set(list)];

// Meal lists are free-text in the source fragments. "pencuci_mulut" (dessert) is a category, not a meal,
// so it is normalised to the snack window; "lewat_malam" and the rest pass through unchanged.
function normalizeMeals(raw) {
  const meals = uniq(w(raw).map((meal) => (meal === 'pencuci_mulut' ? 'snek' : meal)).filter((meal) => MEALS.has(meal)));
  return meals.length > 0 ? meals : ['snek'];
}

function normalizeWeather(raw) {
  const weather = uniq(w(raw).filter((item) => WEATHER.has(item)));
  return weather.length > 0 ? weather : ['panas'];
}

// Moods describe craving/feel; preparation and temperature tags (grilled, cooling, soup, fried) belong to
// dietary guidance. Misplaced tokens are moved to `dietary` instead of being silently dropped.
function splitMoodsAndDietary(moodsRaw, dietaryRaw) {
  const dietary = new Set(w(dietaryRaw));
  const moods = [];
  for (const token of w(moodsRaw)) {
    if (MOODS.has(token)) {
      if (!moods.includes(token)) moods.push(token);
    } else if (DIETARY.has(token)) {
      dietary.add(token);
    }
  }
  return { moods: moods.length > 0 ? moods : ['tradisional'], dietary: [...dietary] };
}

/**
 * d(id, nameMs, nameEn, descMs, descEn, state, alsoStates, category, min, max, meals, weather, moods,
 *   dietary, community, spice, warmth, query, wiki)
 * `alsoStates`: '*' = all 16 states/FTs (nationwide staple); array = extra associations.
 * Prices are coarse, clearly-labelled estimates in MYR, not verified menu prices.
 */
export const d = (id, nameMs, nameEn, descMs, descEn, state, alsoStates, category, min, max, meals, weather, moods, dietary, community, spice, warmth, query, wiki, cuisine = 'malaysia', halalGuidance = null) => {
  const { moods: normalizedMoods, dietary: normalizedDietary } = splitMoodsAndDietary(moods, dietary);
  return {
    ...(cuisine !== 'malaysia' ? { cuisine } : {}),
    ...(halalGuidance ? { halalGuidance } : {}),
    id,
    nameMs,
    nameEn,
    descMs,
    descEn,
    state,
    states: alsoStates === '*' ? STATES : uniq([...(state === 'nationwide' ? [] : [state]), ...alsoStates]),
    category,
    priceMin: min,
    priceMax: max,
    meals: normalizeMeals(meals),
    weather: normalizeWeather(weather),
    moods: normalizedMoods,
    dietary: normalizedDietary,
    // Communities are space-separated lists; hyphenate compound names in the source (e.g. "Iban-Dayak").
    community: w(community),
    spice,
    warmth,
    commonsQuery: query,
    wiki: wiki || null,
  };
};
