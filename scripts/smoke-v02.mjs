// Capped live smoke checks for the v0.2 external dependencies. Real network is used on purpose;
// output is recorded honestly in docs/QA_REPORT.md. No paid API, key or account is involved.
//   node scripts/smoke-v02.mjs
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USER_AGENT = 'MakanApaMY-v0.2-smoke/1.0 (local QA; https://github.com/V3XXXX/danexlab-makanapamy)';
const results = [];

function record(name, status, detail) {
  results.push({ name, status, detail });
  console.log(`[${status}] ${name}: ${detail}`);
}

async function fetchWithTimeout(url, init = {}, ms = 20_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// 1) Open-Meteo (weather) -----------------------------------------------------
try {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=3.14&longitude=101.69&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=Asia%2FKuala_Lumpur';
  const res = await fetchWithTimeout(url);
  const body = await res.json();
  const current = body?.current;
  if (res.ok && current && typeof current.temperature_2m === 'number') {
    record('Open-Meteo forecast (KL, rounded coords)', 'PASS', `HTTP ${res.status}, temp ${current.temperature_2m}°C, code ${current.weather_code}, humidity ${current.relative_humidity_2m}%`);
  } else {
    record('Open-Meteo forecast (KL, rounded coords)', 'FAIL', `HTTP ${res.status}, unexpected payload`);
  }
} catch (error) {
  record('Open-Meteo forecast (KL, rounded coords)', 'FAIL', String(error?.message ?? error));
}

// 2) Nominatim reverse geocode (explicit, rounded, single request, identifying UA) ----
try {
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.search = new URLSearchParams({
    format: 'jsonv2', lat: '3.14', lon: '101.69', zoom: '14', addressdetails: '1', 'accept-language': 'ms,en',
  }).toString();
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } });
  const body = await res.json();
  const address = body?.address ?? {};
  const label = address.suburb ?? address.city ?? address.town ?? body?.display_name?.split(',')?.[0] ?? '(no label)';
  if (res.ok && body?.address) {
    record('Nominatim reverse geocode (3.14, 101.69)', 'PASS', `HTTP ${res.status}, label "${label}", state "${address.state ?? 'n/a'}"`);
  } else {
    record('Nominatim reverse geocode (3.14, 101.69)', 'FAIL', `HTTP ${res.status}, no address in payload`);
  }
} catch (error) {
  record('Nominatim reverse geocode (3.14, 101.69)', 'FAIL', String(error?.message ?? error));
}

// 3) Overpass single endpoint: small bounded query (no mirror rotation) --------
try {
  const query = `[out:json][timeout:18];(nwr["amenity"~"^(restaurant|fast_food|cafe)$"](around:400,3.14,101.69););out center 8;`;
  const res = await fetchWithTimeout('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', Accept: 'application/json', 'User-Agent': USER_AGENT },
    body: `data=${encodeURIComponent(query)}`,
  }, 25_000);
  const body = await res.json();
  const elements = Array.isArray(body?.elements) ? body.elements : [];
  if (res.ok && elements.length > 0) {
    const sample = elements.slice(0, 2).map((element) => element.tags?.name).filter(Boolean).join(', ');
    record('Overpass bounded query (around 400 m, KL centre)', 'PASS', `HTTP ${res.status}, ${elements.length} element(s) returned (sample: ${sample || 'unnamed'})`);
  } else {
    record('Overpass bounded query (around 400 m, KL centre)', 'FAIL', `HTTP ${res.status}, elements=${elements.length}`);
  }
} catch (error) {
  record('Overpass bounded query (around 400 m, KL centre)', 'FAIL', String(error?.message ?? error));
}

// 4) Google Maps URL format (official URL scheme; no network call to Google) ---
try {
  const search = new URL('https://www.google.com/maps/search/?api=1');
  search.searchParams.set('query', 'Nasi Lemak restoran near 3.14,101.69');
  const directions = new URL('https://www.google.com/maps/dir/?api=1');
  directions.searchParams.set('destination', '3.14,101.69');
  const ok = search.href === 'https://www.google.com/maps/search/?api=1&query=Nasi+Lemak+restoran+near+3.14%2C101.69'
    && directions.href === 'https://www.google.com/maps/dir/?api=1&destination=3.14%2C101.69'
    && !search.href.includes('key=') && !directions.href.includes('origin=');
  record('Official Google Maps URL format (search + directions)', ok ? 'PASS' : 'FAIL', ok
    ? `${search.href} | ${directions.href}`
    : 'URL structure did not match the documented api=1 scheme');
} catch (error) {
  record('Official Google Maps URL format (search + directions)', 'FAIL', String(error?.message ?? error));
}

// 5) New dish source URLs reachable (schema + live check, deduped, capped concurrency)
try {
  const foods = JSON.parse(await readFile(path.join(root, 'src', 'data', 'foods.json'), 'utf8'));
  const newDishes = foods.filter((food) => food.cuisine !== 'malaysia' || food.id === 'vegetarian-bowl');
  const urls = [...new Set(newDishes.flatMap((food) => food.sources.map((source) => source.url)))];
  const queue = [...urls];
  const failures = [];
  let reachable = 0;
  const workers = Array.from({ length: 5 }, async () => {
    while (queue.length > 0) {
      const url = queue.shift();
      if (!url) break;
      let ok = false;
      for (let attempt = 0; attempt < 2 && !ok; attempt += 1) {
        try {
          let res = await fetchWithTimeout(url, { method: 'HEAD', redirect: 'follow', headers: { 'User-Agent': USER_AGENT } }, 12_000);
          if (res.status === 405 || res.status === 403) {
            res = await fetchWithTimeout(url, { redirect: 'follow', headers: { 'User-Agent': USER_AGENT } }, 12_000);
          }
          ok = res.status >= 200 && res.status < 400;
          if (!ok) failures.push(`${url} -> HTTP ${res.status}`);
        } catch (error) {
          if (attempt === 1) failures.push(`${url} -> ${String(error?.message ?? error)}`);
        }
      }
      if (ok) reachable += 1;
    }
  });
  await Promise.all(workers);
  record('New dish source URLs reachable', failures.length === 0 ? 'PASS' : 'FAIL', `${reachable}/${urls.length} reachable across ${newDishes.length} new dishes${failures.length ? `; failures: ${failures.slice(0, 5).join('; ')}` : ''}`);
} catch (error) {
  record('New dish source URLs reachable', 'FAIL', String(error?.message ?? error));
}

const failed = results.filter((result) => result.status === 'FAIL');
console.log(`Smoke summary: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length === 0 ? 0 : 1);
