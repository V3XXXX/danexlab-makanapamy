// Validates every reference URL in src/data/foods.json.
//   node scripts/verify-sources.mjs            → schema checks + live HTTP reachability check
//   node scripts/verify-sources.mjs --offline  → schema checks only (no network)
// Live checks use a small concurrency pool, a timeout and one retry on transient failures.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const offline = process.argv.includes('--offline');
const CONCURRENCY = 8;
const TIMEOUT_MS = 12_000;
const ALLOWED_HOSTS = new Set(['en.wikipedia.org', 'ms.wikipedia.org', 'commons.wikimedia.org']);
const USER_AGENT = 'MakanApaMY-source-check/0.1 (local QA script)';

const foods = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));

const schemaProblems = [];
const targets = [];
let totalRefs = 0;
if (!Array.isArray(foods) || foods.length === 0) schemaProblems.push('foods.json is empty or not an array');

for (const food of foods) {
  if (!Array.isArray(food.sources) || food.sources.length === 0) {
    schemaProblems.push(`${food.id}: missing sources array`);
    continue;
  }
  const seen = new Set();
  for (const source of food.sources) {
    totalRefs += 1;
    const label = typeof source?.label === 'string' ? source.label.trim() : '';
    const raw = typeof source?.url === 'string' ? source.url : '';
    if (!label) schemaProblems.push(`${food.id}: source with empty label`);
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      schemaProblems.push(`${food.id}: invalid source URL "${raw}"`);
      continue;
    }
    if (parsed.protocol !== 'https:') schemaProblems.push(`${food.id}: source URL must use https — ${raw}`);
    if (!ALLOWED_HOSTS.has(parsed.hostname)) schemaProblems.push(`${food.id}: unexpected source host ${parsed.hostname}`);
    if (seen.has(raw)) schemaProblems.push(`${food.id}: duplicate source URL ${raw}`);
    seen.add(raw);
    targets.push({ id: food.id, url: raw });
  }
}

const uniqueUrls = [...new Set(targets.map((target) => target.url))];
console.log(`Sources schema: ${foods.length} dishes, ${totalRefs} references, ${uniqueUrls.length} unique URLs`);
if (schemaProblems.length > 0) {
  console.error(`Schema check FAILED with ${schemaProblems.length} problem(s):`);
  for (const problem of schemaProblems.slice(0, 40)) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log('Sources schema: OK (https only, allowed Wikimedia/Wikipedia hosts, labels present, no duplicate within a dish)');

if (offline) {
  console.log('Offline mode: skipped live HTTP reachability checks.');
  process.exit(0);
}

async function check(url, attempt = 1) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
    });
    clearTimeout(timer);
    if (response.status === 429 || response.status >= 500) {
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
        return check(url, attempt + 1);
      }
      return { ok: false, status: response.status, error: `HTTP ${response.status}` };
    }
    return { ok: response.status >= 200 && response.status < 400, status: response.status, error: response.ok ? '' : `HTTP ${response.status}` };
  } catch (error) {
    clearTimeout(timer);
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return check(url, attempt + 1);
    }
    return { ok: false, status: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

const results = [];
let cursor = 0;
async function worker() {
  while (cursor < uniqueUrls.length) {
    const index = cursor;
    cursor += 1;
    const url = uniqueUrls[index];
    const outcome = await check(url);
    results[index] = { url, ...outcome };
    process.stdout.write('.');
    if (results.filter((item) => item).length % 50 === 0) process.stdout.write('\n');
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
process.stdout.write('\n');

const failed = results.filter((item) => item && !item.ok);
const ok = results.length - failed.length;
console.log(`Live reachability: ${ok}/${uniqueUrls.length} unique source URLs responded with HTTP 2xx/3xx`);
if (failed.length > 0) {
  console.error(`Live source check found ${failed.length} unreachable URL(s):`);
  for (const item of failed.slice(0, 30)) console.error(`  - ${item.url} (${item.error})`);
  if (failed.length > 30) console.error(`  … and ${failed.length - 30} more`);
  process.exit(1);
}
console.log('Source URLs: OK');
