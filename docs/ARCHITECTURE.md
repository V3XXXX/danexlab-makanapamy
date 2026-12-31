# Architecture — MakanApaMY

_Updated for v0.2.0 (location-first, dual-mode, single Overpass endpoint, Google Maps URL hybrid)._

## 1. Overview

MakanApaMY is a **client-only static PWA**. All product logic, data and assets ship in the built bundle. External network calls are limited to free, keyless, CORS-enabled public services:

```text
Browser (React SPA, hash routes)
├── Local JSON catalogue (src/data/foods.json, 203 dishes) ──► deterministic dish engine
├── Local town list (src/data/locations.ts, ~47 towns)      ──► manual coarse location
├── LocalStorage (danex.makanapamy.v1.*)
│     onboarding.v2 · location.v2 · dietaryPreference.v2 · allowReportedHalal.v2
│     favourites · passport · savedPlaces.v2 · weather/places/geocode caches
├── Service Worker ──► precache app shell + local assets; APIs strictly network-only
├── Browser Geolocation (permission, explicit click only) ──► coordinates rounded to 2 d.p.
├── Open-Meteo ──► weather widget (optional, 20-min cache, manual fallback)
├── Nominatim ──► reverse geocode after explicit GPS fix only (30-day cache, no autocomplete)
├── Overpass API (single endpoint overpass-api.de) ──► real nearby establishments
├── OSM tile servers ──► Leaflet map tiles on /peta (required attribution)
└── Official Google Maps URLs (navigation only, on click) ──► search + directions
```

No backend, no database, no API keys, no analytics, no runtime AI. **Google Places is not called** (`GOOGLE_PLACES_ENABLED = false`) because it requires a paid billing account and conflicts with RM0.

## 2. Stack decisions

| Layer | Choice | Why |
| --- | --- | --- |
| Build | Vite 8 + React 19 + TypeScript strict | Fast static build, top-level `base: './'` support |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) + CSS variables | Tokenised DanexLab palette, light/dark themes |
| Icons | Lucide React | Lightweight, tree-shaken, consistent |
| Motion | `motion` (Motion for React) | Roulette/reveal choreography, respects reduced motion |
| Routing | `react-router-dom` HashRouter | Static/subpath/offline-safe deep links; old routes preserved |
| Maps | Leaflet 1.9 + OSM raster tiles (legacy `/peta` view) | No key, open data, mature |
| PWA | vite-plugin-pwa (injectManifest) + custom `src/sw.ts` | Precached hashed assets, runtime caching, offline shell |
| Tests | Vitest + Testing Library + Playwright (Chrome) | Unit, integration, real-browser E2E |
| Assets | Sharp + Node scripts | WebP conversion, icon generation, audits, screenshots |

## 3. Routes and navigation

| Route | Page | Primary nav? |
| --- | --- | --- |
| `#/` | Home — onboarding gate, mode A dish / mode B place | Yes: Utama / Home |
| `#/katalog` | Catalogue (203 dishes, search/filter/sort/paginate) | Yes: Jelajah / Explore |
| `#/berdekatan` | Nearby — real establishment discovery (Overpass) | Yes: Berdekatan / Nearby |
| `#/simpanan` | Saved favourites + saved places | Yes: Simpanan / Saved |
| `#/peta` | Legacy Leaflet map with nearby search | Secondary “More” |
| `#/pasport` | Food Passport | Secondary “More” |
| `#/tetapan` | Settings — location, dietary, local data, privacy | Secondary “More” |
| `#/tentang` | About, credits, AI disclosure | Secondary “More” |
| `*` | Bilingual 404 | — |

Mobile has a four-item bottom nav; secondary destinations and language/theme toggles live in the menu. First visit anywhere shows the two-step onboarding gate (`onboarding.v2`), re-openable via Settings → reset onboarding.

## 4. Data model

### Food (dish catalogue)

```ts
type Cuisine = 'malaysia' | 'fast_food' | 'italian' | 'western' | 'japanese' | 'korean' | 'chinese' | 'thai'
  | 'indonesian' | 'vietnamese' | 'middle_eastern' | 'indian' | 'cafe' | 'bakery' | 'dessert';
type HalalGuidance = 'no_non_halal_ingredients' | 'contains_non_halal' | 'variable' | 'unknown';
type DietaryPreference = 'halal' | 'non_halal' | 'all';

interface Food {
  id: string; nameMs: string; nameEn: string; descMs: string; descEn: string;
  state: string; states: string[];            // 'Seluruh Malaysia' + '*' for nationwide
  category: Category; priceMin: number; priceMax: number; // estimated MYR
  meals: Meal[]; weather: WeatherTag[]; moods: Mood[]; dietary: DietaryTag[];
  cuisine: Cuisine;                            // existing v0.1 dishes default 'malaysia'
  halalGuidance?: HalalGuidance;               // derived when absent (pork/wild-boar/alcohol → contains_non_halal)
  image: string; imageAlt: string;
  imageCredit: { author: string; license: string; licenseUrl: string; sourceUrl: string; via: 'Wikimedia Commons' };
  sources: { label: string; url: string }[];
  community: string[]; spice?: 0|1|2|3; warmth?: 0|1|2|3;
}
```

Current catalogue: **203 dishes** across 15 cuisines: 167 Malaysian (incl. vegetarian bowl) + 36 international/fast-food/café/bakery/dessert. Halal guidance distribution: `no_non_halal_ingredients` 162, `contains_non_halal` 21, `variable` 20. Photos: 83 Wikimedia Commons WebP + 120 fallback illustration. `npm run audit:data` validates unique IDs, bilingual copy, states, category, ordered positive prices, attribution, local images, sources, cuisine enum and halal guidance completeness/derivation; `scripts/verify-sources.mjs` validates 286 references across 272 unique URLs.

### Location

```ts
type SavedLocation = {
  source: 'gps' | 'manual';
  label: string;              // e.g. 'Kuala Lumpur', 'George Town', reverse-geocoded area
  lat: number; lon: number;   // rounded to 2 decimal places before storage/use
  locationId?: string;        // manual town id
  accuracyM?: number;         // only when source === 'gps'
  savedAt?: number;
};
```

Geolocation is requested only on an explicit button press. Every error path (denied, timeout, unavailable, unsupported, inaccurate) has an honest message and manual/skip alternatives. Nominatim reverse geocode runs only after a successful GPS fix with rounded coordinates and an identifying User-Agent; result cached under `geocode.reverse` for 30 days, max 20 entries.

A fresh GPS fix also returns `precise` coordinates that are kept only in React state (`AppContext.preciseCoords`, never in LocalStorage or API requests). `withPreciseDistances()` in `src/lib/placeRecommend.ts` recomputes approximate establishment distances from that in-memory origin for display/sorting; the Overpass query, cache key, reverse geocode and Google Maps URLs continue to use the rounded 2-dp location. Manual selection, clearing location, resetting onboarding or reloading discards the precise origin.

### Establishments (Overpass)

```ts
type PlaceKind = 'restaurant' | 'fast_food' | 'cafe' | 'food_court' | 'hawker_stall' | 'ice_cream' | 'bakery';
type EstablishmentDietaryStatus = 'verified_halal' | 'reported_halal' | 'non_halal' | 'unknown';

interface NearbyPlace {
  id: string; name: string; kind: PlaceKind;
  lat: number; lon: number;
  cuisine?: string; brand?: string; openingHours?: string; address?: string;
  phone?: string; website?: string;
  dietaryStatus: EstablishmentDietaryStatus;
  dietaryEvidence?: string;   // e.g. 'diet:halal=yes' or 'diet:halal=no'
  cuisineTags?: string[];     // actual OSM cuisine tags only
}
```

Dietary status is derived **only** from explicit OSM tags: `diet:halal=yes` → `reported_halal` (community-reported, never official certification), `diet:halal=no` → `non_halal`, otherwise `unknown`. No `verified_halal` entries are currently sourced. Status is never inferred from names, brands, cuisine, ethnicity or missing tags. Price/menu/open-now are absent by design.

### LocalStorage keys

All under prefix `danex.makanapamy.v1.`:

| Key | Purpose |
| --- | --- |
| `onboarding.v2` | `{ completed: true, version: 2, completedAt }` |
| `location.v2` | `SavedLocation` or null |
| `dietaryPreference.v2` | `'halal' \| 'non_halal' \| 'all'` |
| `allowReportedHalal.v2` | boolean, only effective in Halal mode; reset when leaving Halal |
| `favourites`, `passport` | v0.1 saved dish ids |
| `savedPlaces.v2` | `SavedEstablishment[]` |
| `weather.cache`, `places.cache.*`, `geocode.reverse` | bounded API caches |
| language/theme keys | v0.1 preferences |

## 5. Recommendation engine

### Dish mode (`src/lib/recommend.ts`)

1. **Hard filters (never relaxed):** dietary preference — `halal` keeps only `no_non_halal_ingredients` (plus `variable` only when `allowReportedHalal` is explicitly on; `contains_non_halal`/`unknown` excluded); `non_halal` keeps only `contains_non_halal`; `all` keeps everything. Dietary tag exclusions, meal, state and category.
2. **Soft filters (relaxable):** budget band (`under5`, `5to10`, `10to20`, `20to40`, `free`), cuisine, mood, weather; `budgetMin` overlap check `food.priceMax < budgetMin` excludes. Empty-state relaxations are listed explicitly and keep dietary preference intact.
3. **Scoring:** budget fit, mode boost, meal/state/mood/weather match, dietary confidence, deterministic seeded jitter. Ties broken by id.
4. **Result invalidation:** any change to mode, dietary preference, budget, radius, cuisine or advanced filter clears the shown result; empty-state relax buttons keep the relaxed result visible.

Legacy six modes (pokai, student, baru-gaji, hujan, diet-esok, cuaca) remain available under advanced filters; weather comes from Open-Meteo with a manual fallback.

### Place mode and Nearby (`src/lib/placeRecommend.ts`, `src/lib/places.ts`)

- Overpass query covers `amenity=restaurant|fast_food|cafe|food_court|hawker_stall|ice_cream` and `shop=bakery|pastry|confectionery|ice_cream` within 1/3/5/10 km (500–10000 m clamp, default 3000, limit 60).
- Single endpoint `https://overpass-api.de/api/interpreter`, POST form body, 12 s timeout, 10 min cache keyed by rounded 2-dp coords + radius, throttle, dedupe by OSM id and normalised name + coarse location. No mirror rotation.
- Nearby results reveal 12 cards at a time with a bilingual “Show more” control, so a 60-place response does not render an endless card wall.
- Haversine distance is approximate (UI labels it with ≈). Sorting: Recommended, Nearest, Cuisine, Dietary. Kind/cuisine filters run locally on cached results without refetching.
- Halal mode: only `reported_halal` (after explicit opt-in) or `verified_halal`; unknown and non-halal excluded; empty state explains insufficiency, links to official JAKIM directory and offers a generic Google Maps search. Wherever Google Maps search links appear in Halal mode (dish result, place error/result/empty, Nearby error/empty/list), a bilingual disclaimer states the results are not official halal certification and points to the JAKIM portal. Non-Halal: only `non_halal`. All: everything with status badges.
- Failure/empty/offline states are explicit. Offline with no cache throws without network; offline with cache returns `source: 'cache', stale: true` and the UI labels it as stale cache, never as live. Changing location or radius invalidates displayed results; refresh is manual.

### Google Maps links (`src/lib/mapsLinks.ts`)

- Search: `https://www.google.com/maps/search/?api=1&query=<term> [near <lat>,<lon> | Malaysia]`; coordinates rounded to 2 d.p. (the user's stored location is already coarse; the in-memory precise GPS fix is never passed here); `Malaysia` fallback used when no location is stored.
- Directions: `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lon>` — destination only, no origin/travel mode claims at runtime; optional `travelMode` argument exists for tests only. For establishments, `<lat>,<lon>` are the **original public OpenStreetMap coordinates** kept by `parseOverpassElements()` (not rounded), so the link points to the actual establishment and never to the user's position.
- Terms cover dish/cuisine/brand/establishment or generic `restoran`/`restaurant`. In Halal mode, Google Maps search links carry an explicit “not official halal certification” disclaimer and JAKIM link. No API key, token, embedded map or Google script.

## 6. Network resilience

| Service | Timeout | Cache | Fallback |
| --- | --- | --- | --- |
| Open-Meteo | 6 s AbortController | 20 min per rounded coord/city, max 12 entries | Manual weather selector + cached reading + explainer |
| Overpass (single endpoint) | 12 s | 10 min per rounded 2-dp location + radius | In-memory session reuse + LocalStorage cache (labelled, stale-labelled when offline) + calm error with Google Maps search fallback and manual retry; no mirror rotation |
| Nominatim reverse geocode | 8 s | 30 days, max 20 entries | GPS coordinates remain usable with generic “Lokasi semasa” label and manual override |
| OSM tiles | browser | SW stale-while-revalidate bounded cache | App + nearby list remain usable; map shows graceful tile error note |

Throttling: in-flight dedupe, user-triggered only, no background polling.

## 7. Privacy and security

- Coordinates never leave the browser except to Open-Meteo (2 dp), Overpass (2 dp) and Nominatim (2 dp, explicit GPS action only). Raw GPS precision is kept only in memory for the session's approximate distance display and is never stored or transmitted.
- No third-party scripts, analytics, cookies or fingerprinting.
- Google Maps is opened only by user link clicks; no request to Google from the app itself. Google Places stays disabled.
- Share card is generated client-side on Canvas; Web Share only on explicit click.
- Production CSP is injected by `cspPlugin()` in `vite.config.ts`: `default-src 'self'`; `connect-src 'self' https://api.open-meteo.com https://overpass-api.de https://nominatim.openstreetmap.org`; `img-src 'self' data: blob: https://tile.openstreetmap.org`; no objects, frames or form actions.
- Untrusted data: React escaping throughout; no `dangerouslySetInnerHTML` on remote data; Overpass names sanitised and length-capped; external links use `rel="noopener noreferrer"`.
- No secrets, `.env` files or API keys; `npm run audit:repo` gates this.

## 8. PWA strategy

- `vite-plugin-pwa` `injectManifest` with `src/sw.ts`: precaches built assets, local food images, fonts and icons (123 entries at v0.2).
- Home and Nearby — the two primary modes — are eagerly bundled; secondary routes remain lazy-loaded. Eager Nearby removed a lazy-chunk layout shift on direct `/berdekatan` loads.
- Navigation fallback to cached `index.html`; same-origin static assets cache-first; OSM tiles in a separate bounded cache; Open-Meteo, Overpass and Nominatim are strictly NetworkOnly in the SW so stale API data is never replayed silently.
- `registerType: 'prompt'` with manual registration in `src/lib/pwa.ts` (`./sw.js`, scope `./`); manifest `start_url: './'`, relative icons; works under subpath.

## 9. Deployment

- `vite build` → static `dist/` (base `./`). Works at any static subpath.
- `.github/workflows/ci.yml`: install, verify (typecheck, lint, tests, build, audits), Playwright E2E against subpath build.
- `.github/workflows/pages.yml`: manual `workflow_dispatch` only (owner-gated).
- **v0.2.0 Public Beta** is live at <https://v3xxxx.github.io/danexlab-makanapamy/> (tag `v0.2.0`, release commit `215a45c`, published 2026-12-31 via manual Pages run 52941839376 after owner approval). The v0.1.0-rc.1 baseline tag (`a8d9b5b`) remains untouched. CI run 52941823749 passed on `215a45c`.

## 10. Risks & mitigations

| Risk | Mitigation |
| --- | --- |
| Halal status misread as certification | Conservative dish guidance, explicit labels, `reported_halal` evidence shown, never infer status, JAKIM link, exclude variable recipes in strict mode |
| Overpass endpoint rate-limited or down | Single bounded POST query, 12 s timeout, 10 min cache, manual retry, Google Maps fallback, honest error; no silent mirror rotation |
| Nominatim usage policy | Explicit GPS action only, no autocomplete/search, rounded coords, 30-day cache, max 20 entries, identifying User-Agent, fallback label |
| Google Places expectations | Disabled by default and documented; only official keyless Maps URLs used; no key/billing |
| Commons photo mismatch or bad licence | Strict licence allow-list, audit scripts, neutral fallback illustration, full credits |
| Weather API blocked | Manual weather override + cache + clear error |
| Dataset claims overreach | Estimate labels, non-certification notes, variable-recipe flags, source links, audit script |
| Font licensing | Fontsource OFL packages, notices included |
| Stale data shown as live | SW NetworkOnly for APIs; cache source + stale flag displayed; offline refresh explicitly labelled |
