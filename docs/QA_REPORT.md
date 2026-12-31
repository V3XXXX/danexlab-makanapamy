# QA Report — MakanApaMY v0.2.0 (Public Beta)

Snapshot date: **2026-12-31**. This report records local verification of the **v0.2.0 Public Beta** (DanexLab Experiment 001) and, once published, the post-deployment smoke of the public site. Nothing in this report has been estimated or projected: figures are copied from actual command runs on 2026-12-31.

> **Publication status:** v0.2.0 was approved for publication by the owner on 2026-12-31 and published as a **Public Beta** at <https://v3xxxx.github.io/danexlab-makanapamy/> from tag `v0.2.0` (based on `main`, previous tag `v0.1.0-rc.1` at `a8d9b5b`). CI, deployment and post-deploy verification results are recorded in §9 and §12.

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (`Microsoft Windows NT 10.0.26300.0`), PowerShell 5.1 |
| Node.js / npm | v26.15.1 / 12.0.2 (project requires Node ≥ 22.12) |
| Git | 2.56.1.windows.2; branch `feature/v0.2-location-first`, base commit `a8d9b5b` (`main`, tag `v0.1.0-rc.1`) |
| Browser for E2E / Lighthouse / screenshots | System Google Chrome 160.0.8195.45 |
| Core tool versions | Vite 8.4.6, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.2, Playwright 1.66.1, Lighthouse 13.9.1, axe-core 4.14.1 |
| Package version | `0.2.0` (`package.json` + `package-lock.json`) |

## 1. Static checks, tests and build

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **Passed** — `tsc -b --pretty false`, 0 errors |
| ESLint | `npm run lint` | **Passed** — `eslint . --max-warnings 0`, 0 errors / 0 warnings |
| Unit + integration tests | `npm run test` (`vitest run`) | **Passed** — **14 test files, 174 tests** (duration 15.49 s — final corrections run) |
| Production build | `npm run build` | **Passed** — `tsc -b && vite build`; service worker `dist/sw.js` generated (PWA v2.0.0, injectManifest); **123 precache entries / 7,122.48 KiB** |
| Combined gate | `npm run verify` | **Passed** — typecheck, lint, tests, build, `audit:data`, `audit:images`, `audit:licences`, `audit:repo` |

### Test suite composition (14 files, 174 tests)

| Area | File |
| --- | --- |
| Core utilities: storage keys/fallbacks, formatting, i18n parity, catalogue accessors, share helpers, PWA guards | `tests/unit/core.test.ts` |
| Deterministic dish engine, legacy modes, filters, relaxation, roulette, dietary preference hard filter, budget bands, cuisine | `tests/unit/recommend.test.ts` |
| Halal guidance derivation and dish/establishment status rules | `tests/unit/halal.test.ts` |
| Coarse location rounding, in-memory precise GPS origin, manual town list, geolocation errors, Nominatim request/parse/cache | `tests/unit/location.test.ts` |
| Place filtering, sorting, distance, in-memory precise distance recomputation, place recommendation | `tests/unit/placeRecommend.test.ts` |
| Official Google Maps search/directions URL builders (no key, fallback, coarse search coords, exact unrounded establishment destinations) | `tests/unit/mapsLinks.test.ts` |
| Open-Meteo client, WMO mapping, timeout/cache/fallback | `tests/unit/weather.test.ts` |
| Overpass client: single endpoint, 10 km clamp, expanded query, brand/dietary from tags only, dedupe, bakery/ice cream, cache, offline | `tests/unit/places.test.ts` |
| Home page: hero/modes, dietary hard filters, budget, cuisine, Google Maps links, place mode, Overpass failure, no location | `tests/integration/home.test.tsx` |
| Nearby page (`/berdekatan`): on-demand search, Halal strict + opt-in, Non-Halal, sorting/filtering, progressive reveal (12 at a time), failure, offline, save | `tests/integration/nearby.test.tsx` |
| Catalogue page: search, filters, sort, pagination, URL state, detail modal, computed photo/fallback counts | `tests/integration/catalogue.test.tsx` |
| Favourites, passport, about, 404 and local persistence | `tests/integration/pages.test.tsx` |
| App shell: nav + bottom nav + secondary menu, onboarding gate and flows, GPS rounding/denial, settings, language/theme | `tests/integration/app.test.tsx` |
| Map page: permission-gated geolocation, single-endpoint Overpass failure/offline fallback, retry | `tests/integration/map.test.tsx` |

### Build output (production)

| Artifact | Raw | Approx. gzip |
| --- | --- | --- |
| `dist/index.html` | 2,792 B | — |
| `dist/manifest.webmanifest` | 664 B | — |
| `dist/assets/index-*.css` | 55,091 B | — |
| `dist/assets/leaflet-*.css` | 15,125 B | — |
| `dist/assets/AppContext-*.js` (main app chunk) | 337,277 B | — |
| `dist/assets/react-vendor-*.js` | 248,156 B | — |
| `dist/assets/motion-*.js` | 174,132 B | — |
| `dist/assets/leaflet-*.js` (lazy map route) | 148,180 B | — |
| `dist/assets/index-*.js` | 131,684 B | — |
| `dist/sw.js` | 33,505 B | — |
| Precache manifest | **123 entries / 7,122.48 KiB** | — |

Fonts are self-hosted WOFF2 assets (Space Grotesk, Plus Jakarta Sans, IBM Plex Mono). No external font or CDN requests occur at runtime.

## 2. Data, images, licences and sources

| Audit | Command | Result |
| --- | --- | --- |
| Dataset | `npm run audit:data` | **Passed** — **203 dishes**: 83 Wikimedia Commons photos, 120 original fallback illustrations; 16/16 states & federal territories associated (15/16 state-primary; Putrajaya via association); 15 cuisines (167 Malaysian incl. vegetarian, 36 international/fast-food/café/bakery/dessert); categories: nasi 29, mi 33, lauk 47, roti 19, sup 6, snek 23, kuih 19, pencuci mulut 16, minuman 11; halal guidance: `no_non_halal_ingredients` 162, `contains_non_halal` 21, `variable` 20 |
| Photo licences in dataset | `npm run audit:data` | CC BY-SA 4.0 ×47, CC BY 2.0 ×10, CC BY-SA 2.0 ×8, CC BY-SA 3.0 ×7, CC0 ×5, CC BY 3.0 ×2, Public domain ×2, CC BY 4.0 ×1, CC BY-SA 2.5 ×1 — all accepted free licences |
| Images & credits | `npm run audit:images` | **Passed** — 83 WebP files at 960×720, total 5.67 MB, average 70 KB, largest `yong-tau-foo.webp` 178 KB; 120 dishes use `public/food/fallback.svg`; 0 orphan images; `docs/CREDITS.md` lists all 83 photo credits |
| Licence inventory | `npm run audit:licences` | **Passed** — 633 npm packages inventoried (85 uninstalled platform optional packages skipped); no missing or disallowed licences; 3 font licence texts present; `docs/LICENCE_INVENTORY.md` regenerated |
| Source schema (offline) | `node scripts/verify-sources.mjs --offline` | **Passed** — 203 dishes, **286 references, 272 unique URLs**; HTTPS only; allowed Wikipedia/Wikimedia Commons hosts; labels present; no duplicate URL within a dish |
| Source reachability (live) | `node scripts/verify-sources.mjs` | **Passed** — **272/272 unique source URLs responded with HTTP 2xx/3xx** |

Honesty checks enforced by `scripts/audit-data.mjs`: unique IDs, Malay + English copy, state associations, category, ordered estimated MYR ranges, meals, weather/mood tags, dietary tags, cuisine enum, halal guidance completeness and derivation consistency, image path, credit/licence and ≥1 reference. No halal-certification, nutrition, rating, menu or opening-hours claims are stored for dishes; establishments only display tags actually returned by OSM. During QA, one new dish source URL (`https://en.wikipedia.org/wiki/Penyet`) returned HTTP 404 in the live smoke; it was corrected to the existing article `https://en.wikipedia.org/wiki/Ayam_penyet`, the catalogue was rebuilt, and the full source check then passed 272/272.

**Halal data note:** `verified_halal` exists in the model but **no establishment currently carries it** because no free, keyless, licence-compatible source of official halal certification was integrated. OSM `diet:halal=yes` is shown only as `reported_halal` (community-reported) and only in Halal mode after explicit opt-in. This is a deliberate honesty limitation, not an oversight.

## 3. End-to-end tests (Playwright)

Command: `npm run test:e2e` (Playwright reused the running local production subpath preview on `http://127.0.0.1:4173/danexlab-makanapamy/`, which served the freshly built `dist/` from the final tree) against desktop Chrome 1440×900 and mobile Chrome emulation 390×844 (DPR 2, touch), `reducedMotion: 'reduce'`, `ms-MY` locale, `Asia/Kuala_Lumpur` timezone.

**Result: 57 passed, 0 failed (51 desktop + 6 mobile), 2.4 min.**

| Spec | Desktop | Mobile | Coverage highlights |
| --- | --- | --- | --- |
| `tests/e2e/home.spec.ts` | 8 | — | New hero and single CTA; mode switching resets stale results; budget/cuisine/advanced filters; empty-state relax shows result immediately; weather fallback; details/share/download/copy; Google Maps link; closed `<details>` behaviour |
| `tests/e2e/v02.spec.ts` | 18 | — | Dietary hard filters (Halal / Non-Halal / All) + opt-in persistence + no relax; exact unrounded Google Maps establishment directions + generic halal-mode Google Maps disclaimer; budget bands; cuisine discovery toggle; location-aware dish Google Maps link + `Malaysia` fallback; place mode metadata, official directions/search/OSM links, save, another, single POST `(around:3000,3.14,101.69)`; Halal strict empty + explanation + JAKIM `halal.gov.my` link + Google Maps fallback + opt-in reported only; Non-Halal only explicit; Overpass failure 1→2 calls; no location asks user; Nearby on-demand search, count, live source, nearest sort, kind/cuisine filters, status badges, radius/location invalidation, Halal/Non-Halal paths, empty/fail/offline (cached stale labelled, no live claim), save persistence; Settings dietary/reset/opt-in, location change, clear dishes/places, privacy copy, reset onboarding with confirmation |
| `tests/e2e/onboarding.spec.ts` | 4 | — | Fresh visit: no geolocation/Overpass/Nominatim before click; manual local list; no preselected preference; Halal opt-in; storage + reload persistence; no overflow; continue without location; place mode then asks for location; GPS allowed sends rounded `lat=3.14&lon=101.69` to Nominatim, stores coarse only, asserts no LocalStorage entry contains precise `3.139612`/`101.686912`, and shows ~40 m (precise in-memory origin) instead of ~340 m (coarse centre) for a stub place, and directions use the stub establishment's exact OSM coordinates (not the user's precise fix); denied alert + skip, completes with Non-Halal |
| `tests/e2e/catalogue.spec.ts` | 3 | — | 24-item pagination + load more; honest photo/illustration counts for 203 dishes; search + category + state + diet + sort; shareable URL filters; attributed detail modal |
| `tests/e2e/pages.spec.ts` | 7 | — | Favourites, passport, about, bilingual 404, language/theme persistence (updated for new EN nav labels) |
| `tests/e2e/shell.spec.ts` | 4 | — | 4 primary nav destinations + secondary menu destinations (Peta/Pasport/Tentang/Tetapan); `aria-current`; location chip; skip link; offline/online notice |
| `tests/e2e/map.spec.ts` | 7 | — | Permission-gated geolocation; rounded Overpass query; **single endpoint host `overpass-api.de`** (1 call, then 2 after manual retry); denial; tile-error notice; offline example fallback; list/markers |
| `tests/e2e/a11y.spec.ts` | 5 | — | axe scans (see §4); keyboard-only roll → detail → focus trap → Escape |
| `tests/e2e/offline-pwa.spec.ts` | 1 | — | Real SW registered at scope `/danexlab-makanapamy/`, precache >100 entries, manifest, offline reload/deep hash routes; offline `/berdekatan` search shows error and **no** `nearby-list` (stale not shown as live) |
| `tests/e2e/mobile.spec.ts` | — | 6 | Bottom nav 4 destinations + secondary More menu; every route fits 390px without horizontal overflow; touch roll/save; mobile place mode + Nearby with refresh → `Live Overpass`; official Google Maps hrefs; fresh mobile onboarding (geolocation spy, manual selection); mobile axe on home/menu/nearby/settings; seeded onboarding bypass |

All network calls in E2E are stubbed with CORS-correct fixtures (including a single Overpass route matcher and `nearbyOverpassBody()` with KFC reported_halal/brand, McDonald's non_halal, Kopi Corner unknown, Sushi Zen reported_halal/japanese) except where failure/offline behaviour is explicitly tested. Tests fail on unexpected console/page errors and assert no horizontal overflow at 390×844 and 1440×900.

### Defects found and fixed during v0.2 QA

| Finding | Fix |
| --- | --- |
| Production CSP `connect-src` did not include Nominatim, so reverse geocoding worked in dev/tests but was blocked in the production build (caught by onboarding E2E) | Added `https://nominatim.openstreetmap.org` to `PRODUCTION_CSP` in `vite.config.ts`; removed unused mirror hosts |
| Service worker still listed removed Overpass mirrors as network-only | Updated `src/sw.ts` to `api.open-meteo.com`, `overpass-api.de`, `nominatim.openstreetmap.org` |
| Onboarding GPS E2E read `location.v2` before finishing step 2 (location is persisted on completion) | Reordered test to complete onboarding first, then assert stored coarse location and absence of raw coordinates |
| Nearby E2E assumed a fixed Overpass stub returned places within 5 km of George Town (stub locations are Kuala Lumpur) | Corrected expectation to the honest empty state (`0 tempat dalam 5 km`) while still asserting the new `(around:5000,5.41,100.33)` query |
| Google Maps fallback query for Malay UI uses `restoran` (not `restaurant`); mobile test double-decoded `%2C` | Corrected test expectations; URLs verified as official `api=1` scheme |
| Offline Nearby with a valid cache: app deliberately returns stale-labelled cache rather than an error | Updated E2E to assert stale-cache label (`Cache`, `cache lama`) and that `Live Overpass` is absent; fresh offline for an uncached radius asserts the offline error with zero extra calls |
| New dish `ayam-penyet` source `en.wikipedia.org/wiki/Penyet` returned HTTP 404 in live smoke | Changed wiki title in catalogue source fragment to `Ayam penyet`, rebuilt catalogue, re-ran smoke and full source check (272/272) |
| `scripts/screenshots-before.mjs` used `document` in `page.evaluate` without ESLint browser global | Added `/* global document */`; lint clean again |
| Final-review visual pass: `/berdekatan` with a full 60-place response rendered all 60 cards in one endless page | Added progressive reveal (12 at a time) with bilingual “Show more” / “Tunjuk lebih banyak” and a “Showing X of Y places” line; new integration test |
| Final-review precision review: `locateCoarsely()` discarded precise GPS coordinates, so nearby estimates used only the 2-dp centre | Added transient `preciseCoords` in `AppContext` + `withPreciseDistances()` for distance display/sorting only; storage, Nominatim, Overpass query/cache and Google Maps URLs remain coarse; unit + E2E coverage |
| Strict Halal empty state lacked a direct official JAKIM link note | Added `near.jakimNote` copy + `halal.gov.my` link in Home and Nearby Halal fallback; E2E assertions added |
| Seeded Lighthouse on `/berdekatan` showed CLS 0.26 (footer jumped when the lazy route chunk replaced the Suspense fallback) | Imported `NearbyPage` eagerly with `HomePage` (primary destination); seeded Nearby Lighthouse CLS 0.047, Performance 90 |
| `scripts/lighthouse.mjs` could not seed returning-user LocalStorage and called `chrome.kill()` as a promise | Seeded via Chrome DevTools Protocol before Lighthouse navigation with `disableStorageReset`, added fresh-home/returning-home/returning-nearby scenarios, and guarded `kill()` in `stopChrome()` |
| `scripts/live-nearby-check.mjs` initially imported `esbuild` (not installed) and its Google Maps validator rejected URL-encoded commas | Loaded real TS modules through Vite `ssrLoadModule`; validated URLs via `new URL().searchParams`; re-parsed recorded live responses with `--offline` (0 extra Overpass requests), 9/9 link pairs OK |
| E2E precise-distance expectation used 100 m from the wrong fixture coordinate | Stub place is at (3.14, 101.687), ~40 m from the precise origin (3.139612, 101.686912) vs ~340 m coarse; test now asserts `40 m` |
| Google Maps directions rounded establishment destinations to 2 d.p., losing the actual OSM location | 1 | `buildGoogleMapsDirectionsUrl()` now uses the original public establishment coordinates unrounded; search fallbacks keep coarse 2-dp; live validator checks destination equals raw OSM element coordinates (offline re-parse 9/9, HEAD 200) |
| Halal-mode Google Maps fallback could be read as halal-certified results | 1 | Added bilingual `near.halalGmapsNote` disclaimer adjacent to Google Maps search links in Halal mode (dish result, place error/result/empty, Nearby error/empty/list); generic fallback query stays `restoran`/`restaurant` with no halal claim; E2E assertions added |
| First corrections E2E run assumed nearby first card was KFC, but default Recommended sort chose McDonald's | 1 | Test now maps the rendered `data-place-id` to its exact fixture coordinates and asserts the unrounded destination, independent of sort order |

## 4. Accessibility

- **axe-core via `@axe-core/playwright`** (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` + best practices) against:
  - Desktop: home, catalogue, nearby with results, favourites, passport, settings, about, 404, map, English home, open dish detail modal, open share modal, first-visit onboarding step 1, step 2, and step 2 with Halal opt-in.
  - Mobile: home, nearby with results, settings, open navigation menu.
  - **Result: 0 serious or critical violations across all scans** (asserted in the passing runs above).
- **Keyboard:** Playwright keyboard-only test rolls, opens a dish detail dialog, verifies focus stays trapped inside and restores focus to the trigger after `Escape`; mobile menu opens/navigates/closes on Escape and restores focus; skip link focuses main content without breaking hash routing.
- **Reduced motion:** E2E and screenshot runs use `reducedMotion: 'reduce'`; unit test setup forces reduced-motion mode; roulette settles via the reduced-motion path.
- **Colour contrast:** functional text uses AA colour tokens in light and dark themes; axe colour-contrast rule passes on all scanned pages.
- **Labels/controls:** dietary radio groups in onboarding and settings, location controls, budget/radius/cuisine buttons and disclosure `<details>` all expose accessible names asserted by role/test id.

## 5. Lighthouse (mobile, production build, subpath)

Command: `node scripts/lighthouse.mjs --no-build` (Lighthouse 13.9.1, headless Chrome 160.0.8195.45, mobile 390×844 form factor, simulated throttling, against `http://127.0.0.1:4188/danexlab-makanapamy/`). Reports are saved locally under `docs_dev/lighthouse/` (gitignored). Three scenarios are measured:

- `fresh-home` — fresh profile, onboarding gate first paint (unchanged scope).
- `returning-home` — seeded returning profile (onboarding complete, Halal preference, Kuala Lumpur manual location, community-reported halal opt-in) at `#/`.
- `returning-nearby` — the same seeded profile at `#/berdekatan` (initial Nearby page with search controls; results only appear after an explicit click and are **not** part of this load measurement).

Seeding is done through the Chrome DevTools Protocol before Lighthouse navigates (a temporary tab on the same origin writes the `danex.makanapamy.v1.*` LocalStorage keys), and Lighthouse runs with `disableStorageReset: true` so the seeded profile survives the measured navigation. The production app itself is not modified for measurement.

| Scenario | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fresh-home` (fresh profile, onboarding gate) | **100** | **100** | **100** | **100** | 1.1 s | 1.1 s | 50 ms | 0.028 | 1.1 s |
| `returning-home` (seeded returning user, `#/`) | **86** | **100** | **100** | **100** | 0.8 s | 0.8 s | 570 ms | 0.036 | 0.9 s |
| `returning-nearby` (seeded returning user, `#/berdekatan`) | **90** | **100** | **100** | **100** | 0.8 s | 0.8 s | 410 ms | 0.047 | 0.8 s |

Findings:
- Fresh entry is unchanged at 100 across all categories.
- Returning-home Performance is 86 **solely because of Total Blocking Time (570 ms, score 52)**; FCP/LCP/Speed Index are 0.8–0.9 s and CLS is 0.036 (100). The long tasks come from initial full-home React render/style work on simulated slow mobile CPU; this is recorded as a known performance limitation, not hidden.
- The first seeded Nearby run scored Performance 81, CLS 0.26 because the lazy `NearbyPage` chunk replaced the Suspense fallback and the footer jumped. Eagerly bundling `NearbyPage` (a primary destination) improved it to **Performance 90, CLS 0.047 (score 99)**, with remaining TBT 410 ms (score 67).
- Accessibility, Best Practices and SEO remain 100 in all three scenarios.

## 6. Bounded live API smoke (real network)

Command: `node scripts/smoke-v02.mjs` (`npm run smoke:live`). This is a limited, capped live check separate from deterministic E2E fixtures. Run on 2026-12-31; output recorded verbatim:

```text
[PASS] Open-Meteo forecast (KL, rounded coords): HTTP 200, temp 27.2°C, code 53, humidity 87%
[PASS] Nominatim reverse geocode (3.14, 101.69): HTTP 200, label "Bukit Bintang", state "n/a"
[PASS] Overpass bounded query (around 400 m, KL centre): HTTP 200, 6 element(s) returned (sample: Restoran Heritage One Station)
[PASS] Official Google Maps URL format (search + directions): https://www.google.com/maps/search/?api=1&query=Nasi+Lemak+restoran+near+3.14%2C101.69 | https://www.google.com/maps/dir/?api=1&destination=3.14%2C101.69
[PASS] New dish source URLs reachable: 37/37 reachable across 37 new dishes
Smoke summary: 5/5 passed
```

Notes:
- The Overpass smoke query was deliberately smaller (`around:400`, 8-element limit) than the app's production query to respect public endpoint capacity; it confirms endpoint reachability and response shape. The app's exact production 3 km query is verified separately below with three bounded requests and was also exercised through the live production UI after deployment (§12.2).
- This smoke was re-run after publication (2026-12-31) and passed 5/5 again; the output above is that post-deploy run (the pre-release run returned temp 27.5°C, code 81, humidity 83%).
- Google Maps URLs were format-checked locally and reachability-checked with HTTP HEAD for the first live-returned Kuala Lumpur pair; opening the generated links on a physical mobile device was **NOT TESTED** in this environment (no device available). Links use Google's documented `api=1` scheme; search queries use coarse 2-dp coordinates and establishment directions preserve original public OSM coordinates.

### Bounded live production 3 km query check (`npm run check:live-nearby`)

Script: `scripts/live-nearby-check.mjs`. It loads the real TypeScript modules through Vite (`buildOverpassQuery`, `parseOverpassElements`, `buildGoogleMapsSearchUrl`, `buildGoogleMapsDirectionsUrl`, `establishmentGoogleMapsTerm`, `MANUAL_LOCATIONS`), so the exact production query string is used with no duplicated SQL. Policy compliance: one single endpoint (`overpass-api.de`), one POST per location, 3 requests total, 35 s sleep between requests, 25 s timeout, identifying User-Agent, no retries/polling. Raw JSON responses and summaries are written to gitignored `docs_dev/`. Run on 2026-12-31:

| Location (rounded) | HTTP | Time | Raw elements | Named food places (cap 60) | Kinds | Dietary statuses from OSM tags |
| --- | --- | --- | --- | --- | --- | --- |
| Kuala Lumpur (3.14, 101.69) | 200 | 841 ms | 120 | 60 | cafe 11, restaurant 42, fast_food 7 | unknown 59, reported_halal 1 (McDonald's, `diet:halal=yes`) |
| Petaling Jaya (3.11, 101.61) | 200 | 704 ms | 120 | 60 | restaurant 52, cafe 3, bakery 1, fast_food 4 | unknown 56, reported_halal 3 (incl. KFC, McDonald's), non_halal 1 (Loong Seng Dim Sum, `diet:halal=no`) |
| Kuala Terengganu (5.33, 103.14) | 200 | 695 ms | 97 | 60 | restaurant 36, cafe 12, bakery 2, fast_food 10 | unknown 60 |

- Production query example (KL): `[out:json][timeout:12];(nwr["amenity"~"^(restaurant|fast_food|cafe|food_court|hawker_stall|ice_cream)$"](around:3000,3.14,101.69);nwr["shop"~"^(bakery|pastry|confectionery|ice_cream)$"](around:3000,3.14,101.69););out center 120;`.
- **Google Maps links for actual returned establishments (after final corrections):** 9/9 tested actual places (first 3 per location) passed URL checks. Search fallback: official `https://www.google.com/maps/search/?api=1&query=<place term> near <coarse lat>,<coarse lon>` (coarse 2-dp around-place centre, no `key`/`token`). Directions: official `https://www.google.com/maps/dir/?api=1&destination=<exact lat>,<exact lon>` where the destination equals **both** the parsed place coordinates and the original raw OSM element's `lat,lon`/`center` (not rounded), with no `origin`/`key`/`token`. Examples: `Old Town` directions `…destination=3.133234%2C101.6890616`; `Yarl` `…destination=3.1339617%2C101.6906715`; `Restoran Heritage One Station` `…destination=3.1404499%2C101.6935743`; `B & Best Seafood Restaurant` `…destination=3.1106329%2C101.6034408`; `Cik Bella Station` `…destination=5.3319904%2C103.1383318`.
- **Live HTTP reachability (informational):** after the destination correction, the first Kuala Lumpur returned place's Google Maps search URL and exact-coordinate directions URL both returned HTTP 200 on HEAD.
- **Re-parse note:** `node scripts/live-nearby-check.mjs --offline` re-parsed the recorded raw JSON files with **0 additional Overpass requests** and confirmed 9/9 link pairs, including exact destination = raw OSM coordinate equality.
- **Post-deploy update:** clicking through the live query in the production browser UI was verified after deployment (§12.2): one real Overpass POST returned 60 places and the rendered links used the exact unrounded destinations. A real physical mobile network and real phone GPS were still not tested; automated E2E continues to use deterministic Overpass stubs.

- The first smoke run failed the source-URL check on `Ayam Penyet`; after the link fix, the whole smoke was re-run and passed 5/5 (see §2).
- Nominatim was called once with rounded coordinates and an identifying User-Agent; no autocomplete/search endpoint was exercised.

## 7. Dependency security

| Command | Result |
| --- | --- |
| `npm audit --omit=dev` | **0 vulnerabilities** (info 0, low 0, moderate 0, high 0, critical 0) in shipped runtime dependencies |
| `npm audit` | **4 moderate, 0 high, 0 critical** |

The 4 moderate findings are in the development-only build toolchain (`vite-plugin-pwa` → `workbox-build` → `glob` → `minimatch`), run at build time on trusted project inputs and not shipped in `dist/`. `npm audit fix --force` would install `workbox-build@7.3.0` as a breaking change and was not applied. No high or critical advisories exist in the full tree.

## 8. Screenshots and visual checks

Commands: `node scripts/screenshots-before.mjs` (read-only captures of live v0.1.0-rc.1) and `node scripts/screenshots.mjs` (local v0.2.0 production build at subpath, system Chrome; Open-Meteo and single-endpoint Overpass responses are deterministic fixtures; map tiles are real OSM tiles at capture time). All files were dimension-verified with Sharp and the social preview assertion (1280×640) passed.

| File | Viewport / purpose |
| --- | --- |
| `docs/screenshots/before-v0.1.0-home-390.png`, `-768.png`, `-1440.png` | Live v0.1.0-rc.1 baseline home at 390×844, 768×1024, 1440×900 |
| `docs/screenshots/home-desktop.png`, `home-result-desktop.png`, `home-place-desktop.png` | v0.2.0 desktop 1440×900: home, dish result, place result |
| `docs/screenshots/home-tablet.png` | v0.2.0 tablet 768×1024 |
| `docs/screenshots/home-mobile.png`, `home-result-mobile.png` | v0.2.0 mobile 390×844 @2x |
| `docs/screenshots/nearby-desktop.png`, `nearby-tablet.png`, `nearby-mobile.png` | Nearby page after search |
| `docs/screenshots/settings-desktop.png` | Settings 1440×900 |
| `docs/screenshots/onboarding-desktop.png`, `onboarding-diet-desktop.png` | Fresh-visit onboarding step 1 and dietary step |
| `docs/screenshots/onboarding-mobile.png`, `onboarding-diet-mobile.png` | Mobile onboarding |
| `docs/screenshots/catalogue-desktop.png`, `catalogue-mobile.png`, `map-desktop.png`, `passport-desktop.png`, `about-desktop.png` | Preserved v0.1 routes re-captured from v0.2.0 build |
| `docs/social-preview.png` | 1280×640 social preview, regenerated for v0.2.0 |

Total: 19 v0.2.0 app captures + 3 baseline captures + 1 social preview + 12 final-review full-page captures + 15 post-deploy live captures.

### Final pre-release review captures (`npm run screenshots:review`)

Command: `node scripts/screenshots-final-review.mjs --no-build`, writing full-page PNGs to `docs/screenshots/final-review/`. Nearby/place states use the **recorded live Overpass responses** from `npm run check:live-nearby` (`docs_dev/live-overpass-*-3000.json`, matched by the rounded query coordinates); Open-Meteo is stubbed for deterministic weather. No establishment data is fabricated.

| File | Size | State |
| --- | --- | --- |
| `01-onboarding-location.png` | 1440×900 | First-time location onboarding |
| `02-onboarding-dietary.png` | 1440×900 | Dietary preference onboarding (no preselection) |
| `03-returning-home.png` | 1440×1863 | Returning-user homepage |
| `04-food-recommendation.png` | 1440×2669 | Food (dish) recommendation |
| `05-nearby-recommendation.png` | 1440×3983 | Nearby recommendation from live KL response (first 12 of 60 + show more) |
| `06-halal-mode.png` | 1440×2327 | Halal mode with explicit community-reported opt-in (McDonald's labelled community-reported) |
| `07-non-halal-mode.png` | 1440×1525 | Non-Halal mode from live PJ response (Loong Seng Dim Sum only) |
| `08-fast-food-discovery.png` | 1440×2777 | Fast-food discovery from live KL response (7 fast_food, statuses honest) |
| `09-google-maps-fallback.png` | 1440×1574 | Strict Halal KL empty state with radius expand, opt-in, Google Maps fallback and JAKIM link |
| `10-mobile-navigation.png` | 780×5926 | Mobile navigation full page (open menu + fixed bottom nav) |
| `10-mobile-navigation-viewport.png` | 780×1688 | Mobile navigation clean viewport companion |
| `11-dark-mode.png` | 1440×1863 | Dark mode (`data-theme=dark`) |

Visual review of these captures found and fixed two issues during the review: a mid-page sticky-header artifact (capture now scrolls to top before snapping) and the 60-card Nearby wall (now progressive reveal, 12 at a time). Full-page captures render fixed elements at their initial viewport position by design; `10-mobile-navigation-viewport.png` is provided as a clean viewport companion. No other release-blocking visual defects were found in the reviewed states. The earlier 19 viewport captures and baseline comparison remain available for the owner's own review.

### Post-deployment live production captures

Captured by `docs_dev/postdeploy-smoke.mjs` from the deployed public site <https://v3xxxx.github.io/danexlab-makanapamy/> on 2026-12-31 (system Chrome, real live Overpass request for Kuala Lumpur, 1440×900 desktop and 390×844 DPR 2 mobile), written to `docs/screenshots/live-v0.2/`:

| File | Viewport | State |
| --- | --- | --- |
| `live-desktop-onboarding.png` | 1440×900 | Fresh-visit onboarding step 1 |
| `live-desktop-onboarding-dietary.png` | 1440×900 | Onboarding step 2 (no preselection) |
| `live-desktop-returning-home.png` | 1440×900 | Returning-user home after reload |
| `live-desktop-halal-dish.png` | 1440×900 | Halal dish result with guidance + Google Maps disclaimer |
| `live-desktop-nearby.png` | 1440×900 | Live nearby results (12 of 60 shown) |
| `live-desktop-fast-food.png` | 1440×900 | Fast-food filter on the same cached live response |
| `live-desktop-halal-empty.png` | 1440×900 | Strict Halal empty state (JAKIM + Google Maps disclaimer) |
| `live-desktop-halal-reported.png` | 1440×900 | Community-reported opt-in results (1 reported_halal place) |
| `live-desktop-offline-catalogue.png` | 1440×900 | Catalogue reloaded offline from service-worker cache |
| `live-mobile-onboarding.png` | 390×844 @2x | Fresh mobile onboarding |
| `live-mobile-returning-home.png` | 390×844 @2x | Returning mobile home |
| `live-mobile-menu.png` | 390×844 @2x | Open mobile menu |
| `live-mobile-nearby.png` | 390×844 @2x | Mobile Nearby route |
| `live-mobile-catalogue.png` | 390×844 @2x | Mobile catalogue route |
| `live-mobile-settings.png` | 390×844 @2x | Mobile settings route |

## 9. Release-gate audits and current git state

| Check | Result |
| --- | --- |
| `npm run audit:repo` | **Passed** on the final correction tree and re-run after the post-release documentation commit; 0 secret/email/machine-path findings, all required files present, working tree clean |
| `npm run verify` | **Passed** on the final correction tree (typecheck, lint, 174 tests, build, data/images/licences/repo audits); CI runs the same gate on GitHub |
| Branch / commits | `feature/v0.2-location-first` pushed to origin; correction commit `ae6c1ee`; release positioning/docs commit `215a45c`; fast-forward merged into `main` (`215a45c`); annotated tag `v0.2.0` pushed to the same commit; previous tag `v0.1.0-rc.1` (`a8d9b5b`) untouched |
| Push / merge / tag | **Done** with non-force git commands after owner approval (2026-12-31); no history rewrite |
| CI on GitHub for v0.2.0 | **Passed** — [run 52941823749](https://github.com/V3XXXX/danexlab-makanapamy/actions/runs/52941823749) (`push` to `main`, head `215a45c`, conclusion `success`, 2026-12-31T09:46:23Z) |
| Pages deployment of v0.2.0 | **Deployed** — [run 52941839376](https://github.com/V3XXXX/danexlab-makanapamy/actions/runs/52941839376) (`workflow_dispatch` on `main`, head `215a45c`, conclusion `success`); live at <https://v3xxxx.github.io/danexlab-makanapamy/> |
| GitHub Release | **Published** — [v0.2.0](https://github.com/V3XXXX/danexlab-makanapamy/releases/tag/v0.2.0), title “MakanApaMY v0.2.0 — Public Beta”, latest release, published 2026-12-31T09:54:26Z; notes in `docs/RELEASE_NOTES_v0.2.0.md` |
| Repository metadata | **Updated** on GitHub: description mentions 203 dishes, location-first, OpenStreetMap and exact Google Maps directions; homepage is the live Pages URL; 19 topics (added `location-first`, `openstreetmap`, `overpass-api`, `github-pages`, `experiment-001`); social preview upload remains a manual owner step |
| Live smoke of v0.2.0 on GitHub Pages | **VERIFIED — 37/37 production browser checks passed** plus SW upgrade 8/8; see §12 |

## 10. Known limitations, gaps and owner-gated items

Status labels used: **VERIFIED** (ran and observed pass), **FAILED** (ran and failed, unresolved), **BLOCKED** (cannot proceed without external decision/approval), **NOT TESTED** (not yet exercised).

1. **Google Places API — BLOCKED (intentionally not implemented).** It requires a paid Google Cloud billing account and API key, conflicting with the RM0 non-negotiable. `src/lib/placeProviders.ts` keeps `GOOGLE_PLACES_ENABLED = false` with no key, no billing and no network call. Enabling it needs explicit owner approval and a budget change. **NOT TESTED** against Google Places.
2. **Publishing v0.2.0 — VERIFIED (owner-approved).** Push, fast-forward merge to `main`, tag `v0.2.0`, CI, GitHub Pages deployment, GitHub Release, metadata update and post-deploy smoke were completed on 2026-12-31; see §9 and §12. Social preview upload remains a manual owner step.
3. **Browser coverage — partially NOT TESTED.** E2E, Lighthouse, screenshots and live smoke ran on Chrome only. Firefox and Safari/iOS were not tested; mobile checks are Chrome device emulation (390×844, touch, DPR 2), not physical hardware.
4. **Live production Overpass / Nominatim behaviour through full UI — partially VERIFIED.** Automated E2E uses deterministic Overpass fixtures, but the post-deploy production smoke clicked “Cari tempat berdekatan” in the live site UI, sent one real Overpass POST (60 places within 3 km of Kuala Lumpur), rendered 12 initial cards with progressive reveal, filtered fast food, and exercised strict Halal empty/cache and community-reported opt-in states (§12.2). The exact 3 km query was separately checked for KL, Petaling Jaya and Kuala Terengganu via `npm run check:live-nearby`. Nominatim was live-called with rounded coordinates in `npm run smoke:live` (HTTP 200) but GPS reverse-geocoding through the live UI on a real device was not performed; real-mobile latency was not measured.
5. **Generated Google Maps links on physical devices — NOT TESTED (link generation and reachability VERIFIED).** Format and location-awareness are verified in unit/integration/E2E tests, against 9 actual returned establishments from the live 3 km responses and in the post-deploy production UI: the first live KL place (`Restoran Heritage One Station`) rendered `destination=3.1404499,101.6935743` (exact unrounded OSM node coordinates), its search link was keyless/coarse/around-place, and both links returned HTTP 200 on HEAD. Tapping the links in a Google Maps app on a real phone was not performed here.
6. **Lighthouse returning-user performance — VERIFIED with known limitations.** Fresh-profile home entry scores 100/100/100/100. Seeded returning-user home scores **86** Performance (TBT 570 ms is the only sub-100 audit; FCP/LCP 0.8 s, CLS 0.036) and seeded `/berdekatan` scores **90** (TBT 410 ms, CLS 0.047) after eagerly bundling `NearbyPage` (which removed a 0.26 CLS from the lazy Suspense/footer shift). The remaining TBT on the seeded home is recorded as a known performance limitation, not hidden; no further aggressive code-splitting/deferral was attempted in this review.
7. **Halal coverage is inherently limited.** No `verified_halal` establishments are sourced; OSM `diet:halal=yes` coverage is sparse and community-reported. Strict Halal mode in place mode can often return zero results — the UI explains this and offers JAKIM/Google Maps fallbacks rather than lowering the bar.
8. **Geolocation quality.** GPS accuracy depends on device/browser; inaccurate fixes (>~1 km) are flagged in UI copy. Only coarse 2-dp coordinates are stored and sent.
9. **Data is a curated guide, not an authority.** Dish prices are estimates; halal guidance describes typical recipes and excludes variable dishes from strict mode; descriptions and translations are simplified and may need native-speaker polish. Corrections are welcome via issue templates.
10. **Photo coverage.** 83 of 203 dishes have accepted Wikimedia Commons photos; the other 120 deliberately use the original fallback illustration.
11. **Dev-only npm advisories.** 4 moderate advisories remain in the build toolchain (`glob`/`minimatch`); runtime dependencies have 0 vulnerabilities. Not forced because of the breaking workbox-build downgrade.
12. **PWA install prompts on physical Android/iOS devices** were not tested; offline behaviour was verified in Playwright with real service worker registration, and the v0.1.0-rc.1 → v0.2.0 service-worker upgrade was verified with a real two-phase build test (8/8 checks, §12.3). This upgrade was simulated on localhost from the actual tagged v0.1 build and the v0.2 build, not observed on a physical returning visitor's device.
13. **Legacy `/peta` map page** remains on its v0.1 interaction model (explicit search, default 2000 m radius, local dish fallback) now using the single Overpass endpoint; it is secondary under “More” and was not redesigned in v0.2.
14. **Visual review** of the 12 final-review full-page captures was performed and two issues were fixed (Nearby card wall → progressive reveal; sticky-header capture artifact). Post-deployment desktop and mobile captures (15 files, `docs/screenshots/live-v0.2/`) were captured from the live public site. The repository social preview image still needs a manual upload in GitHub settings; the earlier 19 viewport captures were not individually aesthetically reviewed.

Historical baseline (v0.1.0-rc.1, published): 166 dishes, 83 photos + 83 fallbacks, 122 Vitest tests / 9 files, 31 Playwright tests, Lighthouse 96–100, 236/236 sources, live at <https://v3xxxx.github.io/danexlab-makanapamy/>. Legacy v0.1 report details are preserved in git history of this file at commit `a8d9b5b`.

## 11. Reproduce this report

```bash
npm ci
npm run verify
node scripts/verify-sources.mjs --offline
node scripts/verify-sources.mjs
npm run smoke:live
npm run check:live-nearby      # 3 live Overpass requests; add --offline to re-parse recorded JSON
npm run test:e2e
npm run screenshots:before
npm run screenshots
npm run screenshots:review    # 11-state full-page captures + mobile viewport companion
node scripts/lighthouse.mjs --no-build   # fresh-home, returning-home, returning-nearby
npm audit --omit=dev
npm audit
```

Raw Lighthouse JSON, verify logs and smoke output from this run are kept in gitignored local folders (`docs_dev/`, temp logs) for inspection.


## 12. Post-deployment verification (live production site)

Deployed build: release commit `215a45c` (annotated tag `v0.2.0`), published to GitHub Pages by run `52941839376` on 2026-12-31. Raw outputs are kept in gitignored `docs_dev/` (`postdeploy-smoke.json`, `postdeploy-smoke-log.txt`, `sw-upgrade-v01-to-v02.json`, `postdeploy-smoke-live.txt`, `live-http-check.mjs`).

### 12.1 Deployment, HTTP and metadata

| Check | Actual result |
| --- | --- |
| Public URL | <https://v3xxxx.github.io/danexlab-makanapamy/> — **HTTP 200**; `index.html` 2,786 bytes |
| Production assets match build | HTML references `./assets/index-CQT6a_tV.js`, `motion-DOTxN9y9.js`, `react-vendor-BgsRcYsw.js`, `AppContext-C7AhmVoY.js`, `index-DjB4Kqia.css` — same hashes as the verified local v0.2.0 build |
| Manifest / service worker | `manifest.webmanifest` HTTP 200 (662 bytes); `sw.js` HTTP 200, 33,505 bytes and contains the new `AppContext-C7AhmVoY.js` precache entry |
| Production CSP | `<meta http-equiv="Content-Security-Policy">` present (350 chars): `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; font-src 'self'; connect-src 'self' https://api.open-meteo.com https://overpass-api.de https://nominatim.openstreetmap.org; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'` |
| CI workflow | [Run 52941823749](https://github.com/V3XXXX/danexlab-makanapamy/actions/runs/52941823749) — `push` to `main`, head `215a45c`, **success** (verify + 174 Vitest + build + audits + 57 Playwright E2E + upload build) |
| Pages workflow | [Run 52941839376](https://github.com/V3XXXX/danexlab-makanapamy/actions/runs/52941839376) — `workflow_dispatch` on `main`, head `215a45c`, **success** (verify and build static site, then deploy Pages) |
| GitHub Release | [v0.2.0 — Public Beta](https://github.com/V3XXXX/danexlab-makanapamy/releases/tag/v0.2.0), latest release, published 2026-12-31T09:54:26Z; notes tracked in `docs/RELEASE_NOTES_v0.2.0.md` |
| Repository metadata | Description updated (203 dishes, location-first, OpenStreetMap, exact Google Maps directions), homepage set to the live Pages URL, 19 topics including new `location-first`, `openstreetmap`, `overpass-api`, `github-pages`, `experiment-001`; social preview upload remains a manual owner step |
| Rollback needed? | No critical production regression found; no rollback triggered |

### 12.2 Production browser smoke (real live site)

Script: `docs_dev/postdeploy-smoke.mjs` (Playwright Chromium, system Chrome, fresh browser contexts against the public URL). Result: **37/37 checks passed, 0 failed**, no console errors, no page errors, 1 real Overpass request; no Overpass/Nominatim/Open-Meteo requests occurred before explicit user action.

| Verified on the live site | Actual observed result |
| --- | --- |
| First-time onboarding | Step 1 “Kau dekat mana sekarang?” shown; manual `Kuala Lumpur` stored as coarse `lat: 3.14, lon: 101.69`; step 2 has no preselected diet and finish disabled until a choice; LocalStorage contained no precise coordinates or secrets |
| Privacy before action | 0 requests to Overpass, Nominatim or Open-Meteo before the user tapped location/search actions |
| Returning user | After reload, onboarding is skipped and location chip shows `Kuala Lumpur` |
| Dietary filtering | Halal dish result `Pengat Pisang` showed “Tiada babi/alkohol direkodkan” guidance, Halal opt-in unchecked, Google Maps non-certification disclaimer present; Non-Halal result showed “Mengandungi bahan non-halal”; Halal opt-in absent in Non-Halal mode |
| Dish Google Maps link | Official keyless search URL with coarse around-place `near 3.14,101.69`, no key/token |
| Live nearby discovery | One real Overpass POST returned **60 places within 3 km**; 12 cards rendered initially (`Menunjukkan 12 daripada 60 tempat`), honest statuses (`unknown` / `reported_halal`), progressive “show more” loaded more cards |
| Live directions link | First live place `Restoran Heritage One Station`: directions `https://www.google.com/maps/dir/?api=1&destination=3.1404499%2C101.6935743` (unrounded public OSM node `2455239666`), search `…query=Restoran%20Heritage%20One%20Station%20near%203.14%2C101.69`, OSM link `https://www.openstreetmap.org/node/2455239666`; both Google Maps links returned **HTTP 200** on HEAD |
| Fast-food discovery | Kind filter `fast_food` narrowed the cached live results without a second Overpass request |
| Strict Halal on live data | Returned honest empty state (“Tiada tempat dengan pengesahan halal rasmi…”), JAKIM link `https://www.halal.gov.my/`, generic fallback `restaurant near 3.14,101.69` (no halal claim), non-certification disclaimer, served from cache (still 1 Overpass request); opt-in community-reported showed 1 `reported_halal` card only with disclaimer retained |
| Non-Halal on live KL data | Honest empty (no explicit `non_halal` place in this KL result set); unknown places were not reclassified |
| PWA scope / offline | SW active at `https://v3xxxx.github.io/danexlab-makanapamy/sw.js` with scope `/danexlab-makanapamy/` and `workbox-precache-v2` cache; after going offline and reloading `#/katalog`, catalogue still showed **24 of 203 dishes** (same as online) from the real SW cache |
| Mobile 390×844 | No horizontal overflow (0 px) on returning home, open menu, `#/berdekatan`, `#/katalog`, `#/tetapan`; fresh mobile onboarding shown correctly with 0 px overflow |
| Console / network | **0 console errors, 0 page errors**; 2 failed requests were browser-aborted `net::ERR_ABORTED` (Open-Meteo forecast and Plus Jakarta Sans italic font) when the test toggled offline/reloaded — no HTTP 4xx/5xx and no functional failure |

Captures from this run: 15 PNG files in `docs/screenshots/live-v0.2/` (9 desktop 1440×900, 6 mobile 390×844 @2x), including onboarding, returning home, Halal dish, live nearby, fast-food, strict Halal empty, community-reported Halal, offline catalogue, mobile menu and mobile routes.

### 12.3 Service-worker upgrade v0.1.0-rc.1 → v0.2.0

Test: `docs_dev/sw-upgrade-v01-to-v02.mjs`. A fresh browser context loaded the actual built `v0.1.0-rc.1` tag (old hashed entry `index-BpkBeLZg.js`, old SW 33,522 bytes) on a local origin/subpath; the server then switched the same origin/subpath to the current v0.2.0 `dist/` (new entry `index-CQT6a_tV.js`, new SW 33,505 bytes), simulating a GitHub Pages deployment replacement. Result: **8/8 checks passed**, 0 console errors, 0 page errors, 0 failed requests.

- v0.1 SW active, controlling, precached 120 entries including `index-BpkBeLZg.js` and not the v0.2 chunk.
- After the switch, `registration.update()` installed the v0.2 SW as **waiting** (old page remained on v0.1 assets) and the in-app update prompt appeared: “Versi baharu MakanApaMY tersedia.” / button “Muat semula”.
- Clicking **Muat semula** activated the waiting SW and reloaded into the v0.2 build (`index-CQT6a_tV.js`); new SW active and controlling, no waiting/installing worker, `AppContext-C7AhmVoY.js` present in the precache and the old `index-BpkBeLZg.js` entry removed.
- After going offline, a reload of the updated build still served the app shell (onboarding title “Kau dekat mana sekarang?”).

This is a real service-worker lifecycle test on localhost using the tagged v0.1 build and the v0.2 build, not a physical returning visitor on the production origin; the production origin uses the same relative `sw.js` scope/update mechanism.

### 12.4 Post-deploy bounded live API smoke

`npm run smoke:live` was re-run after publication and passed **5/5**:

- Open-Meteo forecast (KL, rounded coords): HTTP 200, temp 27.2°C, code 53, humidity 87%.
- Nominatim reverse geocode (3.14, 101.69): HTTP 200, label “Bukit Bintang”.
- Overpass bounded query (around 400 m, KL centre): HTTP 200, 6 elements (sample: Restoran Heritage One Station).
- Official keyless Google Maps URL format: PASS.
- New dish source URLs reachable: 37/37.

### 12.5 Reproduce post-deploy checks

```bash
node docs_dev/postdeploy-smoke.mjs       # relies on gitignored local script/evidence
npm run smoke:live
gh run view 52941823749 --repo V3XXXX/danexlab-makanapamy
gh run view 52941839376 --repo V3XXXX/danexlab-makanapamy
gh release view v0.2.0 --repo V3XXXX/danexlab-makanapamy
```

Service-worker upgrade test: rebuild the `v0.1.0-rc.1` tag in a temporary worktree, then run the two-phase server test documented in `docs_dev/progress.md`.
