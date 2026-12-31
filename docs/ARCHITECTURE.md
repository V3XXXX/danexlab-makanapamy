# Architecture — MakanApaMY

## 1. Overview

MakanApaMY is a **client-only static PWA**. All product logic, data, and assets ship in the built bundle. External network calls are limited to three optional, keyless, CORS-enabled public services:

```text
Browser (React SPA, hash routes)
├── Local JSON catalogue (src/data/foods.json, bundled) ──► deterministic engine
├── LocalStorage (danex.makanapamy.v1.*) ──► prefs / favourites / passport / caches
├── Service Worker ──► precache app shell + runtime cache
├── Open-Meteo ──► current weather (lat/lon or chosen city), 20-min cache, fallback manual weather
├── Wikimedia Commons assets ──► downloaded at build/prep time (not runtime); credits bundled
├── Overpass API ──► nearby eateries (explicit permission), 10-min cache, endpoint rotation, offline fallback
└── OSM tile servers ──► Leaflet map tiles, required attribution
```

No backend, no database, no API keys, no analytics.

## 2. Stack decisions

| Layer | Choice | Why |
| --- | --- | --- |
| Build | Vite 8 + React 19 + TypeScript strict | Fast static build, top-level `base: './'` support |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) + CSS variables | Tokenised DanexLab palette, easy dark/light themes |
| Icons | Lucide React | Lightweight, tree-shaken, consistent |
| Motion | `motion` (Motion for React) | Roulette and reveal choreography, respects reduced motion |
| Routing | `react-router-dom` HashRouter | Static/subpath/offline-safe deep links |
| Maps | Leaflet 1.9 + OSM raster tiles | No key, open data, mature |
| PWA | vite-plugin-pwa (injectManifest) + custom `src/sw.ts` | Precached hashed assets, runtime caching, offline shell |
| Tests | Vitest + Testing Library + Playwright (Chrome channel) | Unit, integration, real-browser E2E |
| Assets | Sharp + Node scripts | WebP conversion, icon generation, audits |

## 3. Directory layout

```text
.
├── .github/workflows/ci.yml, pages.yml           # CI; Pages deploy is manual-dispatch/owner-gated
├── .opencode/agents/*.md                         # project-local Danex agents
├── .opencode/skills/                             # project-local audit skills
├── docs/                                         # research, design, credits, QA, release checklist
├── docs_dev/                                     # planning + progress checkpoints
├── public/                                       # fonts, food images, icons, manifest assets
├── scripts/                                      # fetch-images, prepare-data, icons, audits, screenshots
├── src/
│   ├── components/                               # brand, layout, cards, roulette, share card, map
│   ├── data/                                     # foods.json + typed accessors + static options
│   ├── lib/                                      # engine, mode presets, i18n, weather, places, storage, format
│   ├── pages/                                    # Home, Catalog, MapPage, Favourites, Passport, About
│   ├── sw.ts                                     # injectManifest service worker
│   ├── App.tsx, main.tsx, index.css
├── tests/                                        # unit/integration + e2e + fixtures
└── ...
```

## 4. Data model

```ts
type Lang = 'ms' | 'en';
type Meal = 'sarapan' | 'tengah_hari' | 'malam' | 'snek' | 'lewat_malam';
type WeatherTag = 'hujan' | 'panas' | 'sejuk';
type Mood = 'pedas' | 'berkuah' | 'rangup' | 'manis' | 'sihat' | 'berat' | 'ringan' | 'tradisional';
type DietaryTag = 'vegetarian-friendly' | 'vegan-friendly' | 'contains-pork' | 'contains-beef' | 'contains-seafood' | 'contains-egg' | 'contains-dairy' | 'spicy' | 'no-beef' | 'no-pork' | 'grilled' | 'fried' | 'soup';

interface Food {
  id: string; nameMs: string; nameEn: string; descMs: string; descEn: string;
  state: string;                      // primary association or 'Seluruh Malaysia'
  states: string[];                   // filterable associations ('*' = nationwide)
  category: Category; priceMin: number; priceMax: number; // estimated MYR
  meals: Meal[]; weather: WeatherTag[]; moods: Mood[]; dietary: DietaryTag[];
  image: string; imageAlt: string;
  imageCredit: { author: string; license: string; licenseUrl: string; sourceUrl: string; via: 'Wikimedia Commons' };
  sources: { label: string; url: string }[];
  community: string[];                // e.g. ['Melayu'], ['Cina','Peranakan']
  spice?: 0|1|2|3; warmth?: 0|1|2|3;  // engine signals
}
```

`foods.json` is validated by `npm run audit:data` (count, uniqueness, schema, valid states/meals/dietary, prices positive and ordered, attribution complete, local image exists, sources present).

## 5. Recommendation engine

Pure functions in `src/lib/recommend.ts`:

1. **Filter** by max budget (`priceMin <= maxPrice` OR `priceMin <= budget` with `budgetFit` score; strict for modes), meal, state, mood, dietary avoidances (`no-pork` excludes `contains-pork`; `vegetarian` keeps `vegetarian-friendly`/`vegan-friendly`), category, search.
2. **Score** remaining dishes: budget fit (does priceMin–priceMax sit comfortably inside budget), mode boost, meal match, state match, mood match, weather match, dietary confidence, small deterministic jitter seeded by `seed`.
3. **Sort** descending score then id for stable ties. Return top matches with localised reasons.
4. `pickRandom(pool, rng)` and roulette reel builder are deterministic with injected RNG (tests use seeded RNG; UI uses crypto-driven seed).

Modes are presets of `{maxPrice, meal, moods, dietary, weatherMode, label}`:

| Mode | Intent | Rules |
| --- | --- | --- |
| `pokai` | Wallet is on life support | maxPrice ≤ RM6, filling snacks/rice/noodles, cheap fit weighted |
| `student` | Student budget + filling + nearby campus vibes | maxPrice ≤ RM10, heavy/filling, quick, no alcohol |
| `baru-gaji` | Payday treat | minPrice ≥ RM10 preferred, “berat”/seafood/celebratory, no budget cap |
| `hujan` | Rainy-day comfort | soup/warm/berkuah, weather `hujan` match, hot drinks acceptable |
| `diet-esok` | “Diet esok, hari ini balas dendam” | lighter options: `sihat`, `ringan`, vegetarian-friendly, non-fried; humorous disclaimer that it is not medical advice |
| `cuaca` | Weather-smart | Uses detected/selected weather condition → rain/soup mode, hot → cooling/light, cool → warm |

Weather, mode, budget, meal, state, mood and dietary filters compose; if no dish matches all strict constraints, the UI explains which constraint(s) emptied the pool and offers one-tap relaxations (never silently ignores user constraints).

## 6. Network resilience

| Service | Timeout | Cache | Fallback |
| --- | --- | --- | --- |
| Open-Meteo | 6s AbortController | 20 min LocalStorage per rounded coord/city; max 12 entries | Manual weather selector (Hujan/Panas/Sejuk) + cached reading + explainer |
| Overpass | 12s per endpoint | 10 min LocalStorage per rounded 2-dp location + radius; 2 MB cap | Rotate 3 endpoints, then cached result, then curated “contoh kawasan” static list + error explainer |
| OSM tiles | browser | SW stale-while-revalidate limited cache | App + nearby list still usable; map shows graceful tile error note |

Throttling: in-flight dedupe + minimum interval between identical calls; user-triggered only (no background polling).

## 7. Privacy and security

- Coordinates never leave the browser except to `api.open-meteo.com` (rounded to 2 dp before weather request) and Overpass query (rounded to 2 dp) for nearby places.
- No third-party scripts, no analytics, no cookies, no fingerprinting.
- Share card generated fully client-side on Canvas; Web Share only on explicit click.
- Content Security Policy meta is injected into the production build by `cspPlugin()` in `vite.config.ts` (and the service worker `src/sw.ts` handling is scoped): allows only self, Open-Meteo, Overpass instances and OSM tiles; `img-src` self/data/blob/tiles; `connect-src` limited. It ships as a meta tag because GitHub Pages cannot set response headers.
- All user-supplied search text rendered as text (React escaping); no `dangerouslySetInnerHTML` on remote data. Overpass names sanitised and length-capped.
- External links use `rel="noopener noreferrer"`.

## 8. PWA strategy

- `vite-plugin-pwa` `injectManifest` with `src/sw.ts`: precache all built assets, local food images (up to sensible limit), fonts, icons, `index.html`.
- Navigation fallback to cached `index.html`; runtime cache-first for same-origin images/fonts; network-only for APIs (app handles offline), separate bounded cache for OSM tiles.
- `registerType: 'prompt'` with manual registration in `src/lib/pwa.ts` (`./sw.js`, scope `./`) and an in-app update prompt; manifest `start_url: './'`, `scope: './'`, relative icons. PWA works under subpath.

## 9. Deployment

- `vite build` → static `dist/` (base `./`). Any static host subpath can serve it.
- `.github/workflows/ci.yml`: install, typecheck, lint, test, build, data/image audits, Playwright E2E, upload artifact.
- `.github/workflows/pages.yml`: manual `workflow_dispatch` only (owner-gated), runs `npm run verify`, uses `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages` with `pages: write` and `id-token: write` permissions. Not executed here.
- Subpath test: serve `dist` at `/danexlab-makanapamy/` and verify assets, hash routes, PWA manifest/SW, no 404s.

## 10. Risks & mitigations

| Risk | Mitigation |
| --- | --- |
| Commons photo mismatch or bad licence | Strict extmetadata licence allow-list, search query tuning, manual contact-sheet review, neutral fallback illustration, full credits |
| Overpass public instances slow/down/CORS-blocked | 3 endpoints, short bounded query, cache, curated fallback list, honest UI message |
| Weather API blocked | Manual weather override + cache + clear error |
| 100+ images inflate build | 960px source → 800×600 WebP q72, lazy loading, low-quality placeholder background colour |
| Dataset claims overreach | Estimate labels, non-certification note, source links, review pass |
| Font licensing | Fontsource OFL packages, notices included |
