// Builds src/data/foods.json from the curated source fragments.
// Existing image credits (scripts/data/credits.json) are preserved so the script can be re-run safely.
// Credits and fetch logs live outside public/ so they are not shipped as public web assets.
// Run with: node scripts/build-catalogue.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISHES, STATES } from './catalogue-source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'src', 'data', 'foods.json');
const creditsFile = path.join(root, 'scripts', 'data', 'credits.json');

const FALLBACK_CREDIT = {
  author: 'DanexLab',
  license: 'Original illustration (project licence: MIT)',
  licenseUrl: 'https://opensource.org/license/mit',
  sourceUrl: 'food/fallback.svg',
  via: 'DanexLab original',
};

const communityAliases = { Perak: 'Cina', Pahang: 'Melayu', Labuan: 'Sabah' };

// `title` may be a plain English Wikipedia title or `ms:Title` for a Bahasa Melayu Wikipedia article.
function wikipediaParts(title) {
  if (!title) return { lang: 'en', page: null };
  const match = /^([a-z]{2}):(.+)$/.exec(title);
  return match ? { lang: match[1], page: match[2] } : { lang: 'en', page: title };
}

function wikipediaUrl(title, nameEn) {
  const { lang, page } = wikipediaParts(title);
  if (page) return `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.replaceAll(' ', '_'))}`;
  return `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(`${nameEn} Malaysian food`)}`;
}

let credits = {};
try {
  credits = JSON.parse(await readFile(creditsFile, 'utf8'));
} catch {
  credits = {};
}

const foods = DISHES.map((dish, index) => {
  const credit = credits[dish.id];
  const hasPhoto = credit && credit.image && !credit.fallback;
  const community = [...new Set(dish.community.map((c) => communityAliases[c] ?? c))];
  const rest = { ...dish };
  delete rest.commonsQuery;
  delete rest.wiki;
  const { wiki } = dish;
  const { page: wikiPage } = wikipediaParts(wiki);
  const cuisine = dish.cuisine ?? 'malaysia';
  const nonHalalTags = ['contains-pork', 'contains-wild-boar', 'contains-alcohol'];
  const halalGuidance = dish.halalGuidance
    ?? (dish.dietary.some((tag) => nonHalalTags.includes(tag)) ? 'contains_non_halal' : 'no_non_halal_ingredients');
  return {
    ...rest,
    cuisine,
    halalGuidance,
    community,
    image: hasPhoto ? credit.image : 'food/fallback.svg',
    imageAlt: `${dish.nameMs} — ${dish.nameEn}`,
    imageCredit: hasPhoto
      ? {
          author: credit.author,
          license: credit.license,
          // Wikimedia extmetadata sometimes returns http:// licence URLs; normalise to https.
          licenseUrl: String(credit.licenseUrl ?? '').replace(/^http:\/\//i, 'https://'),
          sourceUrl: credit.sourceUrl,
          via: 'Wikimedia Commons',
        }
      : FALLBACK_CREDIT,
    sources: [
      { label: wiki ? `Wikipedia: ${wikiPage}` : `Wikipedia search: ${dish.nameEn}`, url: wikipediaUrl(wiki, dish.nameEn) },
      ...(hasPhoto ? [{ label: 'Wikimedia Commons file page', url: credit.sourceUrl }] : []),
    ],
    _order: index,
  };
});

// Stable order by curated id; _order is stripped from the final public JSON.
for (const food of foods) delete food._order;

await mkdir(path.dirname(outFile), { recursive: true });
await writeFile(outFile, `${JSON.stringify(foods, null, 2)}\n`, 'utf8');
const withPhotos = foods.filter((f) => f.image !== 'food/fallback.svg').length;
console.log(`Catalogue written: ${foods.length} dishes (${withPhotos} with photos, ${foods.length - withPhotos} fallback)`);
console.log(`States covered: ${STATES.length} + nationwide`);
