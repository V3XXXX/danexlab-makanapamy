// Bounded, policy-compliant live verification of the production Overpass query for three
// representative Malaysian locations (Kuala Lumpur, Petaling Jaya, Kuala Terengganu).
// - Uses the exact production buildOverpassQuery()/parseOverpassElements()/Google Maps helpers
//   by loading the real TypeScript modules through Vite (no duplicated query strings).
// - One single-endpoint POST per location (3 requests total), spaced by OVERPASS_DELAY_MS
//   (default 35 s) with an identifying User-Agent and a 25 s timeout.
// - Raw responses and parsed summaries are written to the gitignored docs_dev/ folder.
// Usage: node scripts/live-nearby-check.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(root, 'docs_dev');
const ENDPOINT = 'https://overpass-api.de/api/interpreter';
const QUERY_RADIUS_M = 3000;
const DELAY_MS = Number(process.env.OVERPASS_DELAY_MS || 35_000);
const OFFLINE = process.argv.includes('--offline');
const TIMEOUT_MS = 25_000;
const USER_AGENT = 'MakanApaMY-v0.2-live-check/1.0 (local QA; https://github.com/V3XXXX/danexlab-makanapamy)';

// Load the real TypeScript modules through Vite so the exact production query builder,
// parser and Google Maps URL helpers are exercised (no duplicated query strings).
const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  resolve: { alias: { '@': path.join(root, 'src') } },
  server: { middlewareMode: true },
});
let mod;
try {
  mod = {
    ...(await server.ssrLoadModule('/src/lib/places.ts')),
    ...(await server.ssrLoadModule('/src/data/locations.ts')),
    ...(await server.ssrLoadModule('/src/lib/mapsLinks.ts')),
  };
} finally {
  await server.close();
}

const LOCATIONS = [
  { id: 'kuala-lumpur', label: 'Kuala Lumpur' },
  { id: 'petaling-jaya', label: 'Petaling Jaya' },
  { id: 'kuala-terengganu', label: 'Kuala Terengganu' },
];

await mkdir(OUT_DIR, { recursive: true });
const summary = [];
let httpFailures = 0;

function countBy(items, key) {
  const out = {};
  for (const item of items) {
    const value = key(item) ?? 'none';
    out[value] = (out[value] ?? 0) + 1;
  }
  return out;
}

async function fetchGoogleStatus(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    return `HTTP ${res.status}${res.headers.get('location') ? ' (redirect present)' : ''}`;
  } catch (error) {
    return `network check inconclusive: ${error?.name === 'AbortError' ? 'timeout' : String(error?.message ?? error).slice(0, 80)}`;
  } finally {
    clearTimeout(timer);
  }
}

console.log(`Bounded live Overpass check: 3 locations × production ${QUERY_RADIUS_M} m query, single endpoint, delay ${DELAY_MS} ms`);
console.log(`Endpoint: ${ENDPOINT}`);

for (let i = 0; i < LOCATIONS.length; i += 1) {
  const { id, label } = LOCATIONS[i];
  const loc = mod.findManualLocation(id);
  if (!loc) throw new Error(`Unknown manual location id: ${id}`);
  const query = mod.buildOverpassQuery(loc.lat, loc.lon, QUERY_RADIUS_M);
  const shownLat = Math.round(loc.lat * 100) / 100;
  const shownLon = Math.round(loc.lon * 100) / 100;
  if (!query.includes(`(around:${QUERY_RADIUS_M},${shownLat},${shownLon})`)) {
    throw new Error(`Production query unexpected for ${label}: ${query}`);
  }
  if (!query.includes(`out center ${mod.PLACE_RESULT_LIMIT * 2};`)) {
    throw new Error('Production query result cap mismatch');
  }
  if (i > 0 && DELAY_MS > 0) await sleep(DELAY_MS);

  const rawFile = path.join(OUT_DIR, `live-overpass-${id}-${QUERY_RADIUS_M}.json`);
  let payload;
  let status = 0;
  let failure;
  let elapsedMs = 0;
  if (OFFLINE) {
    try {
      payload = JSON.parse(await readFile(rawFile, 'utf8'));
      status = 200;
    } catch (error) {
      failure = `offline raw response missing: ${String(error?.message ?? error)}`;
    }
  } else {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      status = res.status;
      if (!res.ok) {
        failure = `HTTP ${res.status}`;
      } else {
        payload = await res.json();
      }
    } catch (error) {
      failure = error?.name === 'AbortError' ? 'timeout' : String(error?.message ?? error);
    } finally {
      clearTimeout(timer);
    }
    elapsedMs = Date.now() - startedAt;
  }

  if (!payload) {
    httpFailures += 1;
    const row = { id, label, lat: shownLat, lon: shownLon, query, status, elapsedMs, error: failure ?? 'no payload' };
    summary.push(row);
    console.log(`\n[${label}] FAILED after ${elapsedMs} ms: ${row.error}`);
    console.log(`  query: ${query}`);
    continue;
  }

  if (!OFFLINE) await writeFile(rawFile, JSON.stringify(payload), 'utf8');
  const parsed = mod.parseOverpassElements(payload, loc.lat, loc.lon, QUERY_RADIUS_M);
  const elements = Array.isArray(payload.elements) ? payload.elements.length : 0;
  const kinds = countBy(parsed, (p) => p.kind);
  const dietary = countBy(parsed, (p) => p.dietaryStatus);
  const evidence = parsed.filter((p) => p.dietaryEvidence.length > 0).length;
  const brands = parsed.filter((p) => p.brand).length;

  // Validate the official Google Maps URL format for the first three actual returned establishments.
  // Directions must preserve the establishment's original public OSM coordinates (no 2-dp rounding);
  // the search fallback still uses the coarse 2-dp centre around the place.
  const linkChecks = parsed.slice(0, 3).map((place) => {
    const directionsUrl = mod.buildGoogleMapsDirectionsUrl(place);
    const searchTerm = mod.establishmentGoogleMapsTerm(place);
    const searchUrl = mod.buildGoogleMapsSearchUrl(searchTerm, { lat: place.lat, lon: place.lon });
    const expectedDestination = `${place.lat},${place.lon}`;
    const coarseDestination = `${(Math.round(place.lat * 100) / 100).toFixed(2)},${(Math.round(place.lon * 100) / 100).toFixed(2)}`;
    const rawElement = (payload.elements ?? []).find((element) => {
      const lat = typeof element.lat === 'number' ? element.lat : element.center?.lat;
      const lon = typeof element.lon === 'number' ? element.lon : element.center?.lon;
      return `${element.type ?? 'node'}/${element.id ?? `${lat},${lon}`}` === place.id;
    });
    const rawLat = typeof rawElement?.lat === 'number' ? rawElement.lat : rawElement?.center?.lat;
    const rawLon = typeof rawElement?.lon === 'number' ? rawElement.lon : rawElement?.center?.lon;
    const rawCoordinates = typeof rawLat === 'number' && typeof rawLon === 'number' ? `${rawLat},${rawLon}` : null;
    let directionsOk = false;
    let searchOk = false;
    let coordinatesMatch = false;
    let destinationParam = '';
    try {
      const d = new URL(directionsUrl);
      const sUrl = new URL(searchUrl);
      const query = sUrl.searchParams.get('query') ?? '';
      destinationParam = d.searchParams.get('destination') ?? '';
      // The URL destination must equal the parsed place coordinates and the original raw OSM node/way centre.
      coordinatesMatch = destinationParam === expectedDestination && rawCoordinates === expectedDestination;
      directionsOk = d.origin === 'https://www.google.com'
        && d.pathname === '/maps/dir/'
        && d.searchParams.get('api') === '1'
        && coordinatesMatch
        && !d.searchParams.has('origin')
        && !d.searchParams.has('key')
        && !d.searchParams.has('token');
      searchOk = sUrl.origin === 'https://www.google.com'
        && sUrl.pathname === '/maps/search/'
        && sUrl.searchParams.get('api') === '1'
        && query.startsWith(searchTerm)
        && query.toLowerCase().includes(`near ${coarseDestination}`)
        && !sUrl.searchParams.has('key')
        && !sUrl.searchParams.has('token');
    } catch {
      // malformed URL stays failed
    }
    return {
      place: place.name,
      placeId: place.id,
      searchUrl,
      directionsUrl,
      searchOk,
      directionsOk,
      coordinatesMatch,
      expectedDestination,
      destinationParam,
      rawCoordinates,
      coarseDestination,
    };
  });

  const row = {
    id, label, lat: shownLat, lon: shownLon, query, status, elapsedMs, rawElements: elements,
    parsedPlaces: parsed.length, kinds, dietary, evidenceTagged: evidence, branded: brands,
    nearest: parsed.slice(0, 5).map((p) => ({
      name: p.name, kind: p.kind, distanceM: p.distanceM, dietaryStatus: p.dietaryStatus, brand: p.brand, cuisine: p.cuisine,
    })),
    linkChecks,
    rawFile: path.relative(root, rawFile),
  };
  summary.push(row);

  console.log(`\n[${label}] HTTP ${status} in ${elapsedMs} ms — ${elements} raw elements → ${parsed.length} named food places (limit 60)`);
  console.log(`  coords: ${shownLat},${shownLon} (query: ${query})`);
  console.log(`  kinds: ${JSON.stringify(kinds)}`);
  console.log(`  dietary: ${JSON.stringify(dietary)} (evidence-tagged: ${evidence}, branded: ${brands})`);
  console.log('  nearest 5:');
  for (const p of row.nearest) {
    console.log(`    - ${p.name} [${p.kind}] ≈${p.distanceM} m · ${p.dietaryStatus}${p.brand ? ` · brand ${p.brand}` : ''}${p.cuisine ? ` · cuisine ${p.cuisine}` : ''}`);
  }
  for (const check of linkChecks) {
    console.log(`  GMaps links for "${check.place}": search ${check.searchOk && check.coordinatesMatch ? 'OK' : 'FAIL'} | directions ${check.directionsOk && check.coordinatesMatch ? 'OK' : 'FAIL'}`);
    console.log(`    search:     ${check.searchUrl}`);
    console.log(`    directions: ${check.directionsUrl}`);
  }

  // Optional live HTTP check of Google Maps links for the first actual place (informational only).
  if (!OFFLINE && i === 0 && linkChecks.length > 0) {
    linkChecks[0].searchHttp = await fetchGoogleStatus(linkChecks[0].searchUrl);
    linkChecks[0].directionsHttp = await fetchGoogleStatus(linkChecks[0].directionsUrl);
    console.log(`  GMaps link HTTP reachability (informational): search ${linkChecks[0].searchHttp} | directions ${linkChecks[0].directionsHttp}`);
  }
}

const outSummary = {
  checkedAt: new Date().toISOString(),
  endpoint: ENDPOINT,
  radiusM: QUERY_RADIUS_M,
  requestsMade: OFFLINE ? 0 : LOCATIONS.length,
  reparsedOffline: OFFLINE,
  delayMs: DELAY_MS,
  httpFailures,
  totalParsedPlaces: summary.reduce((n, row) => n + (row.parsedPlaces ?? 0), 0),
  locations: summary,
};
await writeFile(path.join(OUT_DIR, 'live-nearby-summary.json'), JSON.stringify(outSummary, null, 2), 'utf8');
console.log('\nSummary written to docs_dev/live-nearby-summary.json');
console.log(`Live requests made this run: ${OFFLINE ? 0 : LOCATIONS.length}; HTTP failures: ${httpFailures}; total parsed places: ${outSummary.totalParsedPlaces}`);
process.exit(httpFailures === 0 ? 0 : 1);
