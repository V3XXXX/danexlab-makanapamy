// Image audit: every referenced image exists, is optimised WebP, has a complete accepted credit,
// is listed in docs/CREDITS.md, and no orphan or stray bitmap is shipped.
// Run with: node scripts/audit-images.mjs
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const foodDir = path.join(root, 'public', 'food');
const FALLBACK = 'food/fallback.svg';
const MAX_BYTES = 300 * 1024;
const MIN_BYTES = 2000;

const foods = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));
const credits = JSON.parse(await readFile(path.join(root, 'scripts', 'data', 'credits.json'), 'utf8'));
const creditsDoc = await readFile(path.join(root, 'docs', 'CREDITS.md'), 'utf8').catch(() => '');

const errors = [];
const fail = (message) => errors.push(message);

try {
  const fallbackStat = await stat(path.join(foodDir, 'fallback.svg'));
  const fallbackSvg = await readFile(path.join(foodDir, 'fallback.svg'), 'utf8');
  if (fallbackStat.size < 200 || !/<svg[\s>]/i.test(fallbackSvg)) fail('public/food/fallback.svg is missing or not a valid SVG');
} catch {
  fail('public/food/fallback.svg is missing');
}

const photoFoods = foods.filter((food) => food.image !== FALLBACK);
const fallbackFoods = foods.filter((food) => food.image === FALLBACK);
const expectedFiles = new Set(photoFoods.map((food) => `${food.id}.webp`));

const onDisk = (await readdir(foodDir)).filter((file) => /\.(webp|jpe?g|png|gif|avif)$/i.test(file));
for (const file of onDisk) {
  if (!expectedFiles.has(file)) fail(`orphan image not referenced by foods.json: public/food/${file}`);
}
for (const file of await readdir(foodDir)) {
  if (file.startsWith('_')) fail(`internal file should not live in public/food: ${file}`);
}

let totalBytes = 0;
let largest = { file: '', bytes: 0 };
for (const food of photoFoods) {
  const where = `dish ${food.id}`;
  const file = path.join(foodDir, `${food.id}.webp`);
  let info;
  try {
    info = await stat(file);
  } catch {
    fail(`${where}: missing image file public/food/${food.id}.webp`);
    continue;
  }
  totalBytes += info.size;
  if (info.size > largest.bytes) largest = { file: `${food.id}.webp`, bytes: info.size };
  if (info.size < MIN_BYTES) fail(`${where}: image is suspiciously small (${info.size} bytes)`);
  if (info.size > MAX_BYTES) fail(`${where}: image exceeds ${Math.round(MAX_BYTES / 1024)} KB (${Math.round(info.size / 1024)} KB)`);

  const header = Buffer.alloc(12);
  const handle = await readFile(file);
  handle.copy(header, 0, 0, 12);
  if (header.toString('ascii', 0, 4) !== 'RIFF' || header.toString('ascii', 8, 12) !== 'WEBP') fail(`${where}: file is not a WebP image`);
  try {
    const meta = await sharp(file).metadata();
    if (meta.format !== 'webp') fail(`${where}: sharp reports format ${meta.format}`);
    if (meta.width !== 960 || meta.height !== 720) fail(`${where}: expected 960×720, got ${meta.width}×${meta.height}`);
  } catch (err) {
    fail(`${where}: sharp could not read image (${err.message})`);
  }

  if (food.image !== `food/${food.id}.webp`) fail(`${where}: image path mismatch`);
  const credit = food.imageCredit ?? {};
  for (const field of ['author', 'license', 'licenseUrl', 'sourceUrl', 'via']) {
    if (typeof credit[field] !== 'string' || credit[field].trim() === '') fail(`${where}: credit.${field} is empty`);
  }
  if (!/^https:\/\//.test(credit.licenseUrl ?? '') || !/^https:\/\//.test(credit.sourceUrl ?? '')) {
    fail(`${where}: credit URLs must be https`);
  }
  if (!/Wikimedia Commons/i.test(credit.via ?? '')) fail(`${where}: credit.via must name Wikimedia Commons`);
  if (!/\/wiki\/File:/.test(credit.sourceUrl ?? '')) fail(`${where}: credit.sourceUrl must be a Commons file page`);

  const raw = credits[food.id];
  if (!raw || raw.fallback || raw.image !== food.image) fail(`${where}: scripts/data/credits.json has no matching photo credit`);
  else {
    if (raw.author !== credit.author) fail(`${where}: credit author differs between credits.json and foods.json`);
    if (raw.license !== credit.license) fail(`${where}: credit licence differs between credits.json and foods.json`);
    if (raw.sourceUrl !== credit.sourceUrl) fail(`${where}: credit source differs between credits.json and foods.json`);
  }

  if (!creditsDoc) fail('docs/CREDITS.md is missing — run npm run gen:credits');
  else {
    const creditsUnescaped = creditsDoc.replace(/\\\|/g, '|');
    if (!creditsUnescaped.includes(credit.sourceUrl ?? '\u0000')) fail(`${where}: docs/CREDITS.md does not list its source URL`);
    if (!creditsUnescaped.includes(credit.author ?? '\u0000')) fail(`${where}: docs/CREDITS.md does not list its author`);
  }
}

for (const food of fallbackFoods) {
  if (food.imageCredit?.author !== 'DanexLab' || !/MIT/i.test(food.imageCredit?.license ?? '')) {
    fail(`dish ${food.id}: fallback illustration credit must be DanexLab under the project MIT licence`);
  }
  const raw = credits[food.id];
  if (raw && !raw.fallback) fail(`dish ${food.id}: credits.json still marks a photo that foods.json does not use`);
}

if (errors.length > 0) {
  console.error(`audit:images FAILED with ${errors.length} problem(s):`);
  for (const error of errors.slice(0, 40)) console.error(`  - ${error}`);
  if (errors.length > 40) console.error(`  … and ${errors.length - 40} more`);
  process.exit(1);
}

console.log('audit:images passed');
console.log(`  photos: ${photoFoods.length} WebP files (960×720), total ${(totalBytes / 1024 / 1024).toFixed(2)} MB, avg ${Math.round(totalBytes / Math.max(1, photoFoods.length) / 1024)} KB, largest ${largest.file} ${Math.round(largest.bytes / 1024)} KB`);
console.log(`  fallbacks: ${fallbackFoods.length} dishes use public/food/fallback.svg`);
console.log(`  orphan images: 0; docs/CREDITS.md lists all ${photoFoods.length} photo credits`);
