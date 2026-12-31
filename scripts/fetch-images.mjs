// Fetches appropriately licensed food photography from Wikimedia Commons,
// converts to optimised 4:3 WebP with Sharp, and records full attribution.
//
// Usage:
//   node scripts/fetch-images.mjs                 # fetch missing/fallback dishes (resumable)
//   node scripts/fetch-images.mjs --refresh       # re-fetch every dish
//   node scripts/fetch-images.mjs --only=id1,id2  # specific dishes
//   node scripts/fetch-images.mjs --limit=10      # cap number attempted this run
//
// Only CC0 / public domain / CC BY / CC BY-SA bitmap files are accepted.
// No Google Images, no unlicensed assets. Fallback illustration is used when nothing suitable exists.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DISHES } from './catalogue-source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const foodDir = path.join(root, 'public', 'food');
const dataDir = path.join(root, 'scripts', 'data');
const creditsFile = path.join(dataDir, 'credits.json');
const metaFile = path.join(dataDir, 'fetch-log.json');
const UA = 'MakanApaMYAssetFetcher/0.1 (https://github.com/danexlab/danexlab-makanapamy; static PWA asset preparation)';
const API = 'https://commons.wikimedia.org/w/api.php';

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',').map((s) => s.trim()).filter(Boolean)) : null;
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.slice(8)) : Infinity;

const queryById = new Map(DISHES.map((d) => [d.id, d.commonsQuery]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) => s
  .replace(/<[^>]*>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
  .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/\s+/g, ' ').trim();
const meta = (ext, key) => (ext && ext[key] && ext[key].value != null ? decode(String(ext[key].value)) : '');

function acceptedLicense(name) {
  const n = name.trim();
  if (!n) return false;
  // Reject any non-commercial / no-derivatives variant outright.
  if (/\b(NC|ND)\b|non-?commercial|no-?deriv/i.test(n)) return false;
  if (/^CC0\b/i.test(n)) return true;
  if (/^Public domain\b/i.test(n) || /^PD\b/i.test(n)) return true;
  if (/^CC[ -]BY(?:[ -]SA)?(?:\s+\d(?:\.\d)?)?(?:\s+[A-Za-z]{2,5})?$/i.test(n)) return true;
  return false;
}

function licenseUrl(name, provided) {
  if (provided && /^https?:\/\//i.test(provided)) return provided;
  const n = name.toLowerCase();
  if (n.startsWith('cc0')) return 'https://creativecommons.org/publicdomain/zero/1.0/';
  if (n.startsWith('public domain') || n.startsWith('pd')) return 'https://creativecommons.org/publicdomain/mark/1.0/';
  const m = n.match(/cc[ -]by(?:[ -](sa))?[ -]?(\d(?:\.\d)?)?/);
  if (m) {
    const kind = m[1] ? 'by-sa' : 'by';
    const version = m[2] || '4.0';
    return `https://creativecommons.org/licenses/${kind}/${version}/`;
  }
  return 'https://commons.wikimedia.org/wiki/Commons:Licensing';
}

async function getJson(url, attempts = 3) {
  let wait = 2500;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (res.status === 429 || res.status >= 500) {
        if (i === attempts) throw new Error(`HTTP ${res.status}`);
        await sleep(wait);
        wait *= 2;
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === attempts) throw err;
      await sleep(wait);
      wait *= 2;
    }
  }
  throw new Error('unreachable');
}

async function searchCommons(query) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'search',
    gsrsearch: `${query} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '14',
    prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '1200',
  });
  const data = await getJson(`${API}?${params.toString()}`);
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  return pages.sort((a, b) => (a.index ?? 999) - (b.index ?? 999));
}

const BAD_TITLE = /logo|map|diagram|chart|signboard|signage|restaurant|restoran|kedai|stall|menu|packet|packaging|package|instant|brand|poster|advert|billboard|banner|monument|mural|portrait|people|person|man |woman |chef|illustration|drawing|cartoon|clipart|lagoon|beach|ingredients|in his environment|drinking|kaamatan/i;

async function pickImage(query) {
  const queries = [query, `${query} Malaysia`];
  for (const q of queries) {
    let pages = [];
    try {
      pages = await searchCommons(q);
    } catch (err) {
      console.warn(`  search failed (${q}): ${err.message}`);
      continue;
    }
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      if (!/^image\/(jpeg|png|webp)$/i.test(info.mime || '')) continue;
      if ((info.width || 0) < 640 || (info.height || 0) < 420) continue;
      if (BAD_TITLE.test(p.title || '')) continue;
      const ext = info.extmetadata || {};
      const license = meta(ext, 'LicenseShortName');
      if (!acceptedLicense(license)) continue;
      const artist = meta(ext, 'Artist') || meta(ext, 'Credit') || 'Unknown Wikimedia Commons contributor';
      const src = info.thumburl || info.url;
      if (!src) continue;
      return {
        title: p.title,
        src,
        descriptionUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent((p.title || '').replaceAll(' ', '_'))}`,
        author: artist.slice(0, 120),
        license,
        licenseUrl: licenseUrl(license, meta(ext, 'LicenseUrl')),
        width: info.width,
        height: info.height,
        query: q,
      };
    }
  }
  return null;
}

async function downloadToWebp(url, dest) {
  let wait = 3000;
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
      if (res.status === 429 || res.status >= 500) {
        if (i === 3) throw new Error(`image HTTP ${res.status}`);
        await sleep(wait);
        wait *= 2;
        continue;
      }
      if (!res.ok) throw new Error(`image HTTP ${res.status}`);
      const type = res.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw new Error(`unexpected content-type ${type}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength > 25 * 1024 * 1024) throw new Error('source image too large');
      await sharp(buf, { limitInputPixels: 60_000_000 })
        .rotate()
        .resize(960, 720, { fit: 'cover', position: 'centre', withoutEnlargement: false })
        .webp({ quality: 74, effort: 4 })
        .toFile(dest);
      return true;
    } catch (err) {
      if (i === 3) throw err;
      await sleep(wait);
      wait *= 2;
    }
  }
  throw new Error('unreachable');
}

await mkdir(foodDir, { recursive: true });
await mkdir(dataDir, { recursive: true });
let credits = {};
try { credits = JSON.parse(await readFile(creditsFile, 'utf8')); } catch { credits = {}; }
let log = [];
try { log = JSON.parse(await readFile(metaFile, 'utf8')); } catch { log = []; }

const all = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));
let attempted = 0;
let added = 0;
let missed = 0;

for (const food of all) {
  if (only && !only.has(food.id)) continue;
  if (attempted >= limit) break;
  const existing = credits[food.id];
  if (existing && existing.image && !existing.fallback && !refresh) continue;
  if (existing && existing.fallback && !refresh && !only) continue; // don't hammer Commons for known misses
  attempted++;
  const query = queryById.get(food.id) || `${food.nameEn} food`;
  console.log(`[${food.id}] searching: ${query}`);
  try {
    const pick = await pickImage(query);
    if (!pick) {
      missed++;
      credits[food.id] = { fallback: true, reason: 'no accepted-licence bitmap found' };
      log.push({ id: food.id, query, at: new Date().toISOString(), result: 'miss' });
      await writeFile(creditsFile, `${JSON.stringify(credits, null, 2)}\n`);
      console.log('  -> no accepted image; fallback');
      await sleep(350);
      continue;
    }
    const dest = path.join(foodDir, `${food.id}.webp`);
    await downloadToWebp(pick.src, dest);
    const size = (await sharp(dest).metadata()).size || 0;
    credits[food.id] = {
      image: `food/${food.id}.webp`,
      author: pick.author,
      license: pick.license,
      licenseUrl: pick.licenseUrl,
      sourceUrl: pick.descriptionUrl,
      title: pick.title,
      query: pick.query,
      bytes: size,
    };
    added++;
    log.push({ id: food.id, query: pick.query, title: pick.title, license: pick.license, at: new Date().toISOString(), result: 'ok' });
    await writeFile(creditsFile, `${JSON.stringify(credits, null, 2)}\n`);
    console.log(`  -> ${pick.title} [${pick.license}] by ${pick.author} (${Math.round(size / 1024)} KB)`);
  } catch (err) {
    missed++;
    log.push({ id: food.id, query, at: new Date().toISOString(), result: 'error', error: err.message });
    console.warn(`  -> failed: ${err.message}`);
  }
  await sleep(300);
}

await writeFile(metaFile, `${JSON.stringify(log, null, 2)}\n`);
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-catalogue.mjs')], { stdio: 'inherit' });
console.log(`Done. attempted=${attempted} added=${added} missed=${missed}`);
