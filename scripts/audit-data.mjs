// Dataset audit: schema, coverage, honest attribution shape and duplicate detection.
// Run with: node scripts/audit-data.mjs
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const foods = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));

const STATES = [
  'johor', 'kedah', 'kelantan', 'melaka', 'negeri_sembilan', 'pahang', 'perak', 'perlis',
  'pulau_pinang', 'sabah', 'sarawak', 'selangor', 'terengganu', 'kuala_lumpur', 'labuan', 'putrajaya',
];
const REGIONS = ['nationwide', ...STATES];
const CATEGORIES = ['nasi', 'mi', 'lauk', 'roti', 'sup', 'snek', 'kuih', 'pencuci_mulut', 'minuman'];
const MEALS = ['sarapan', 'tengah_hari', 'malam', 'snek', 'lewat_malam'];
const WEATHER = ['hujan', 'panas', 'sejuk'];
const MOODS = ['pedas', 'berkuah', 'rangup', 'manis', 'sihat', 'berat', 'ringan', 'tradisional'];
const DIETARY = [
  'vegetarian-friendly', 'vegan-friendly', 'contains-pork', 'contains-wild-boar', 'contains-beef',
  'contains-seafood', 'contains-egg', 'contains-dairy', 'contains-gluten', 'contains-alcohol',
  'spicy', 'fried', 'grilled', 'soup', 'cooling',
];
const CUISINES = [
  'malaysia', 'fast_food', 'western', 'japanese', 'korean', 'chinese', 'indian', 'thai', 'indonesian',
  'middle_eastern', 'italian', 'vietnamese', 'cafe', 'bakery', 'dessert', 'seafood', 'vegetarian',
];
const HALAL_GUIDANCE = ['contains_non_halal', 'variable', 'no_non_halal_ingredients', 'unknown'];
const FALLBACK = 'food/fallback.svg';
const LICENSE_PATTERN = /^(CC0\b|Public domain\b|PD\b|CC[ -]BY(?:[ -]SA)?(?:\s+\d(?:\.\d)?)?(?:\s+[A-Za-z]{2,5})?$)/i;

const errors = [];
const fail = (message) => errors.push(message);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isHttp = (value) => typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value);

if (!Array.isArray(foods)) {
  console.error('foods.json is not an array');
  process.exit(1);
}
if (foods.length < 100) fail(`expected at least 100 dishes, found ${foods.length}`);

const ids = new Set();
const nameMsSeen = new Map();
const nameEnSeen = new Map();
const statePrimary = new Map(STATES.map((state) => [state, 0]));
const categoryCount = new Map(CATEGORIES.map((category) => [category, 0]));
const licenseCount = new Map();
let photos = 0;
let fallbacks = 0;

for (const food of foods) {
  const where = `dish ${JSON.stringify(food?.id ?? '<missing id>')}`;
  if (!food || typeof food !== 'object') {
    fail('non-object entry in foods.json');
    continue;
  }
  if (typeof food.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(food.id)) fail(`${where}: id must be a lowercase slug`);
  if (ids.has(food.id)) fail(`${where}: duplicate id`);
  ids.add(food.id);

  for (const field of ['nameMs', 'nameEn', 'descMs', 'descEn', 'imageAlt']) {
    if (!isText(food[field])) fail(`${where}: ${field} must be a non-empty string`);
  }
  if (isText(food.descMs) && food.descMs.length < 25) fail(`${where}: descMs looks too short`);
  if (isText(food.descEn) && food.descEn.length < 25) fail(`${where}: descEn looks too short`);

  const keyMs = String(food.nameMs).toLowerCase();
  const keyEn = String(food.nameEn).toLowerCase();
  if (nameMsSeen.has(keyMs)) fail(`${where}: duplicate Malay name with ${nameMsSeen.get(keyMs)}`);
  if (nameEnSeen.has(keyEn)) fail(`${where}: duplicate English name with ${nameEnSeen.get(keyEn)}`);
  nameMsSeen.set(keyMs, food.id);
  nameEnSeen.set(keyEn, food.id);

  if (!REGIONS.includes(food.state)) fail(`${where}: invalid primary state ${food.state}`);
  if (!Array.isArray(food.states) || food.states.length === 0) fail(`${where}: states must be a non-empty array`);
  else {
    for (const state of food.states) if (!STATES.includes(state)) fail(`${where}: invalid state association ${state}`);
    if (food.state !== 'nationwide' && !food.states.includes(food.state)) fail(`${where}: states must include the primary state`);
  }
  if (!CATEGORIES.includes(food.category)) fail(`${where}: invalid category ${food.category}`);
  else categoryCount.set(food.category, (categoryCount.get(food.category) ?? 0) + 1);
  if (!CUISINES.includes(food.cuisine)) fail(`${where}: invalid cuisine ${food.cuisine}`);
  if (!HALAL_GUIDANCE.includes(food.halalGuidance)) fail(`${where}: invalid halalGuidance ${food.halalGuidance}`);
  if (food.halalGuidance === 'no_non_halal_ingredients'
    && ['contains-pork', 'contains-wild-boar', 'contains-alcohol'].some((tag) => food.dietary.includes(tag))) {
    fail(`${where}: no_non_halal_ingredients conflicts with non-halal dietary tags`);
  }
  if (statePrimary.has(food.state)) statePrimary.set(food.state, (statePrimary.get(food.state) ?? 0) + 1);

  if (!Number.isInteger(food.priceMin) || !Number.isInteger(food.priceMax)) fail(`${where}: prices must be integer MYR estimates`);
  if (food.priceMin < 1 || food.priceMax > 50 || food.priceMin > food.priceMax) fail(`${where}: price range out of bounds (${food.priceMin}–${food.priceMax})`);

  const listCheck = (field, allowed, required = true) => {
    if (!Array.isArray(food[field]) || (required && food[field].length === 0)) {
      fail(`${where}: ${field} must be a non-empty array`);
      return;
    }
    for (const value of food[field]) if (!allowed.includes(value)) fail(`${where}: ${field} has invalid value ${value}`);
    if (new Set(food[field]).size !== food[field].length) fail(`${where}: ${field} has duplicates`);
  };
  listCheck('meals', MEALS);
  listCheck('weather', WEATHER);
  listCheck('moods', MOODS);
  listCheck('dietary', DIETARY, false);

  if (!Array.isArray(food.community) || food.community.length === 0 || !food.community.every(isText)) {
    fail(`${where}: community must be a non-empty array of names`);
  }
  if (!Number.isInteger(food.spice) || food.spice < 0 || food.spice > 3) fail(`${where}: spice must be 0–3`);
  if (!Number.isInteger(food.warmth) || food.warmth < 0 || food.warmth > 3) fail(`${where}: warmth must be 0–3`);

  const credit = food.imageCredit;
  if (food.image === FALLBACK) {
    fallbacks += 1;
    if (!credit || credit.author !== 'DanexLab') fail(`${where}: fallback credit author must be DanexLab`);
    if (!credit || !/MIT/i.test(credit.license ?? '')) fail(`${where}: fallback credit must reference the MIT project licence`);
    if (!credit || credit.sourceUrl !== FALLBACK) fail(`${where}: fallback credit source must be ${FALLBACK}`);
  } else {
    photos += 1;
    if (food.image !== `food/${food.id}.webp`) fail(`${where}: photo path must be food/${food.id}.webp`);
    if (!credit || typeof credit !== 'object') {
      fail(`${where}: missing imageCredit`);
    } else {
      for (const field of ['author', 'license', 'licenseUrl', 'sourceUrl', 'via']) {
        if (!isText(credit[field])) fail(`${where}: imageCredit.${field} is missing`);
      }
      if (!LICENSE_PATTERN.test(credit.license ?? '')) fail(`${where}: licence not accepted: ${credit.license}`);
      if (/\b(NC|ND)\b|non-?commercial|no-?deriv/i.test(credit.license ?? '')) fail(`${where}: NC/ND licences are forbidden`);
      if (!/^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//i.test(credit.licenseUrl ?? '')) fail(`${where}: licence URL must be a Creative Commons or Commons URL`);
      if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/i.test(credit.sourceUrl ?? '')) fail(`${where}: image source must be a Wikimedia Commons file page`);
      if (credit.via !== 'Wikimedia Commons') fail(`${where}: photo credit must say via Wikimedia Commons`);
      if ((credit.author ?? '').trim().toLowerCase() === 'danexlab') fail(`${where}: photo credit author must be the original photographer/uploader`);
      licenseCount.set(credit.license, (licenseCount.get(credit.license) ?? 0) + 1);
    }
  }

  if (!Array.isArray(food.sources) || food.sources.length === 0) {
    fail(`${where}: sources must be a non-empty array`);
  } else {
    for (const source of food.sources) {
      if (!source || !isText(source.label) || !isHttp(source.url)) fail(`${where}: invalid source entry`);
    }
    if (!food.sources.some((source) => /^https:\/\/((en|ms)\.wikipedia\.org|commons\.wikimedia\.org)\//i.test(source.url))) {
      fail(`${where}: sources should reference Wikipedia or Wikimedia Commons`);
    }
    if (food.image !== FALLBACK && !food.sources.some((source) => source.url === credit?.sourceUrl)) {
      fail(`${where}: photo source URL must also appear in sources`);
    }
  }
}

// Every state/FT must be represented through a primary dish or an explicit regional association.
const statesCovered = STATES.filter((state) =>
  foods.some((food) => food.state === state || (Array.isArray(food.states) && food.states.includes(state))),
);
const missingStates = STATES.filter((state) => !statesCovered.includes(state));
if (missingStates.length > 0) fail(`states/FTs with no dish association: ${missingStates.join(', ')}`);
const emptyCategories = [...categoryCount.entries()].filter(([, count]) => count === 0).map(([category]) => category);
if (emptyCategories.length > 0) fail(`categories with no dish: ${emptyCategories.join(', ')}`);
if (photos === 0) fail('no Wikimedia Commons photos in the catalogue');

if (errors.length > 0) {
  console.error(`audit:data FAILED with ${errors.length} problem(s):`);
  for (const error of errors.slice(0, 40)) console.error(`  - ${error}`);
  if (errors.length > 40) console.error(`  … and ${errors.length - 40} more`);
  process.exit(1);
}

console.log('audit:data passed');
console.log(`  dishes: ${foods.length} (${photos} with Wikimedia Commons photos, ${fallbacks} with the original fallback illustration)`);
const primaryCount = [...statePrimary.values()].filter((count) => count > 0).length;
console.log(`  states/FTs associated with at least one dish: ${statesCovered.length}/16 (+ nationwide dishes); with a state-primary dish: ${primaryCount}/16`);
console.log(`  categories: ${CATEGORIES.map((category) => `${category}=${categoryCount.get(category)}`).join(', ')}`);
console.log(`  photo licences: ${[...licenseCount.entries()].sort((a, b) => b[1] - a[1]).map(([license, count]) => `${license}×${count}`).join(', ')}`);
