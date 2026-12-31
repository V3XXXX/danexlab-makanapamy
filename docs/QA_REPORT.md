# QA Report — MakanApaMY v0.2.0 (local release candidate)

Snapshot date: **2026-12-31**. This report records local verification of the **v0.2.0 local release candidate** on branch `feature/v0.2-location-first`. Nothing in this report has been estimated or projected: figures are copied from actual local command runs on 2026-12-31.

> **Publication status:** v0.2.0 is **not pushed, merged, tagged or deployed**. The public repository and GitHub Pages site still serve the owner-approved **v0.1.0-rc.1** baseline (`a8d9b5b`). Live URL <https://v3xxxx.github.io/danexlab-makanapamy/> returned HTTP 200 during this run. Owner approval is required before any publication step.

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
| Unit + integration tests | `npm run test` (`vitest run`) | **Passed** — **14 test files, 172 tests** (duration 14.09 s) |
| Production build | `npm run build` | **Passed** — `tsc -b && vite build`; built in 1.71 s; service worker `dist/sw.js` generated (PWA v2.0.0, injectManifest) |
| Combined gate | `npm run verify` | **Passed** — typecheck, lint, tests, build, `audit:data`, `audit:images`, `audit:licences`, `audit:repo` |

### Test suite composition (14 files, 172 tests)

| Area | File |
| --- | --- |
| Core utilities: storage keys/fallbacks, formatting, i18n parity, catalogue accessors, share helpers, PWA guards | `tests/unit/core.test.ts` |
| Deterministic dish engine, legacy modes, filters, relaxation, roulette, dietary preference hard filter, budget bands, cuisine | `tests/unit/recommend.test.ts` |
| Halal guidance derivation and dish/establishment status rules | `tests/unit/halal.test.ts` |
| Coarse location rounding, manual town list, geolocation errors, Nominatim request/parse/cache | `tests/unit/location.test.ts` |
| Place filtering, sorting, distance, place recommendation | `tests/unit/placeRecommend.test.ts` |
| Official Google Maps search/directions URL builders (no key, fallback, coarse coords) | `tests/unit/mapsLinks.test.ts` |
| Open-Meteo client, WMO mapping, timeout/cache/fallback | `tests/unit/weather.test.ts` |
| Overpass client: single endpoint, 10 km clamp, expanded query, brand/dietary from tags only, dedupe, bakery/ice cream, cache, offline | `tests/unit/places.test.ts` |
| Home page: hero/modes, dietary hard filters, budget, cuisine, Google Maps links, place mode, Overpass failure, no location | `tests/integration/home.test.tsx` |
| Nearby page (`/berdekatan`): on-demand search, Halal strict + opt-in, Non-Halal, sorting/filtering, failure, offline, save | `tests/integration/nearby.test.tsx` |
| Catalogue page: search, filters, sort, pagination, URL state, detail modal, computed photo/fallback counts | `tests/integration/catalogue.test.tsx` |
| Favourites, passport, about, 404 and local persistence | `tests/integration/pages.test.tsx` |
| App shell: nav + bottom nav + secondary menu, onboarding gate and flows, GPS rounding/denial, settings, language/theme | `tests/integration/app.test.tsx` |
| Map page: permission-gated geolocation, single-endpoint Overpass failure/offline fallback, retry | `tests/integration/map.test.tsx` |

### Build output (production)

| Artifact | Raw | Approx. gzip |
| --- | --- | --- |
| `dist/index.html` | 2,792 B | — |
| `dist/manifest.webmanifest` | 664 B | — |
| `dist/assets/index-*.css` | 55,041 B | — |
| `dist/assets/leaflet-*.css` | 15,125 B | — |
| `dist/assets/AppContext-*.js` (main app chunk) | 336,408 B | — |
| `dist/assets/react-vendor-*.js` | 248,156 B | — |
| `dist/assets/motion-*.js` | 174,132 B | — |
| `dist/assets/leaflet-*.js` (lazy map route) | 148,180 B | — |
| `dist/assets/index-*.js` | 117,794 B | — |
| `dist/sw.js` | 33,613 B | — |
| Precache manifest | **125 entries / 7,119.28 KiB** | — |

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

Command: `E2E_REUSE_SERVER=0 npx playwright test --reporter=line` against the **production build served at a repository subpath** (`http://127.0.0.1:4173/danexlab-makanapamy/`), desktop Chrome 1440×900 and mobile Chrome emulation 390×844 (DPR 2, touch), `reducedMotion: 'reduce'`, `ms-MY` locale, `Asia/Kuala_Lumpur` timezone.

**Result: 57 passed, 0 failed (51 desktop + 6 mobile), 2.8 min.**

| Spec | Desktop | Mobile | Coverage highlights |
| --- | --- | --- | --- |
| `tests/e2e/home.spec.ts` | 8 | — | New hero and single CTA; mode switching resets stale results; budget/cuisine/advanced filters; empty-state relax shows result immediately; weather fallback; details/share/download/copy; Google Maps link; closed `<details>` behaviour |
| `tests/e2e/v02.spec.ts` | 18 | — | Dietary hard filters (Halal / Non-Halal / All) + opt-in persistence + no relax; budget bands; cuisine discovery toggle; location-aware dish Google Maps link + `Malaysia` fallback; place mode metadata, official directions/search/OSM links, save, another, single POST `(around:3000,3.14,101.69)`; Halal strict empty + JAKIM/Google fallback + opt-in reported only; Non-Halal only explicit; Overpass failure 1→2 calls; no location asks user; Nearby on-demand search, count, live source, nearest sort, kind/cuisine filters, status badges, radius/location invalidation, Halal/Non-Halal paths, empty/fail/offline (cached stale labelled, no live claim), save persistence; Settings dietary/reset/opt-in, location change, clear dishes/places, privacy copy, reset onboarding with confirmation |
| `tests/e2e/onboarding.spec.ts` | 4 | — | Fresh visit: no geolocation/Overpass/Nominatim before click; manual local list; no preselected preference; Halal opt-in; storage + reload persistence; no overflow; continue without location; place mode then asks for location; GPS allowed sends rounded `lat=3.14&lon=101.69` to Nominatim, stores coarse only, no raw `3.139612`; denied alert + skip, completes with Non-Halal |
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

Command: `node scripts/lighthouse.mjs --no-build` (Lighthouse 13.9.1, headless Chrome 160.0.8195.45, mobile 390×844 form factor, simulated throttling, against `http://127.0.0.1:4188/danexlab-makanapamy/`). Report saved locally at `docs_dev/lighthouse/lighthouse-mobile.json` (gitignored).

| Category | Latest run (2026-12-31) |
| --- | --- |
| Performance | **100** |
| Accessibility | **100** |
| Best Practices | **100** |
| SEO | **100** |

Metrics: First Contentful Paint **1.2 s** (score 99), Largest Contentful Paint **1.2 s** (score 100), Total Blocking Time **70 ms** (score 99), Cumulative Layout Shift **0.028** (score 100), Speed Index **1.2 s** (score 100). Weighted audits below 100: only FCP and TBT.

**Scope caveat (honest):** Lighthouse launches a fresh browser profile and does not seed LocalStorage, so this run measured the app at `/` **with the first-visit onboarding gate rendered first**. It verifies the entry experience's performance, accessibility, best practices and SEO. A seeded returning-user home (hero + controls + weather `<details>`) and the `/berdekatan` result state were **not** measured with Lighthouse in this run (**NOT TESTED**); the v0.1.0-rc.1 baseline's 96/100/100/100 figure is recorded in §8 for historical comparison only and is not a v0.2.0 measurement.

## 6. Bounded live API smoke (real network)

Command: `node scripts/smoke-v02.mjs` (`npm run smoke:live`). This is a limited, capped live check separate from deterministic E2E fixtures. Run on 2026-12-31; output recorded verbatim:

```text
[PASS] Open-Meteo forecast (KL, rounded coords): HTTP 200, temp 27.5°C, code 81, humidity 83%
[PASS] Nominatim reverse geocode (3.14, 101.69): HTTP 200, label "Bukit Bintang", state "n/a"
[PASS] Overpass bounded query (around 400 m, KL centre): HTTP 200, 6 element(s) returned (sample: Restoran Heritage One Station)
[PASS] Official Google Maps URL format (search + directions): https://www.google.com/maps/search/?api=1&query=Nasi+Lemak+restoran+near+3.14%2C101.69 | https://www.google.com/maps/dir/?api=1&destination=3.14%2C101.69
[PASS] New dish source URLs reachable: 37/37 reachable across 37 new dishes
Smoke summary: 5/5 passed
```

Notes:
- The Overpass smoke query was deliberately smaller (`around:400`, 8-element limit) than the app's production query to respect public endpoint capacity; it confirms endpoint reachability and response shape, not the app's full 3 km query latency. The full production query through the app against the live Overpass endpoint was **NOT TESTED** end-to-end in a browser during this run.
- Google Maps URLs were format-checked locally; opening the generated links on a physical mobile device and desktop browser was **NOT TESTED** in this environment (no device available). Links use Google's documented `api=1` scheme with 2-dp coordinates.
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

Total: 19 v0.2.0 app captures + 3 baseline captures + 1 social preview. Automated E2E checks confirm no horizontal overflow at 390×844 and 1440×900 for all routes. Captures were dimension-checked; a line-by-line aesthetic review of every new capture and a comparison against the baseline images is recommended as an owner review step (not claimed as completed here).

## 9. Release-gate audits and current git state

| Check | Result |
| --- | --- |
| `npm run audit:repo` (post-commit) | **Passed** — scanned 165 text files, 0 secret/email/machine-path findings; required community/release files 25/25 present; `.opencode/` 10 local agent files clean; `docs/CREDITS.md` covers 83 photos; `docs/social-preview.png` 1280×640; git: 284 tracked files, working tree clean, `origin` remote present (v0.1 baseline) |
| `npm run verify` | **Passed** locally on final v0.2.0 tree before commit (docs-only edits followed; post-commit `audit:repo` re-run passed) |
| Branch / commit | `feature/v0.2-location-first` at its local release-candidate commit (93 files changed, +9947/−979), based on `main` `a8d9b5b` / tag `v0.1.0-rc.1` |
| Push / merge / tag | **NOT DONE — BLOCKED on explicit owner approval** |
| CI on GitHub for v0.2.0 | **NOT TESTED** — no push occurred, so `.github/workflows/ci.yml` has not run on v0.2.0 |
| Pages deployment of v0.2.0 | **NOT DONE — BLOCKED on owner approval**; live site remains v0.1.0-rc.1 (HTTP 200 verified 2026-12-31) |
| Live smoke of v0.2.0 on GitHub Pages | **NOT TESTED** (no deployment exists) |

## 10. Known limitations, gaps and owner-gated items

Status labels used: **VERIFIED** (ran and observed pass), **FAILED** (ran and failed, unresolved), **BLOCKED** (cannot proceed without external decision/approval), **NOT TESTED** (not yet exercised).

1. **Google Places API — BLOCKED (intentionally not implemented).** It requires a paid Google Cloud billing account and API key, conflicting with the RM0 non-negotiable. `src/lib/placeProviders.ts` keeps `GOOGLE_PLACES_ENABLED = false` with no key, no billing and no network call. Enabling it needs explicit owner approval and a budget change. **NOT TESTED** against Google Places.
2. **Publishing v0.2.0 — BLOCKED on owner approval.** No push, merge to `main`, tag, CI run, Pages deploy or post-deploy live smoke has happened. v0.1.0-rc.1 remains live.
3. **Browser coverage — partially NOT TESTED.** E2E, Lighthouse, screenshots and live smoke ran on Chrome only. Firefox and Safari/iOS were not tested; mobile checks are Chrome device emulation (390×844, touch, DPR 2), not physical hardware.
4. **Live production Overpass / Nominatim behaviour through full UI — partially NOT TESTED.** Automated E2E uses deterministic fixtures; the live smoke used a bounded 400 m Overpass query and a single Nominatim reverse call. The app's full 3 km query latency and Nominatim latency on real mobile networks were not measured.
5. **Generated Google Maps links on physical devices — NOT TESTED.** Format and location-awareness are verified in unit/integration/E2E tests and the live smoke URL check; tapping the links on a real phone and desktop browser was not performed here.
6. **Lighthouse return-user home/Nearby — NOT TESTED.** The 100/100/100/100 run measured the fresh-visit app entry (onboarding gate) because Lighthouse has no seeded profile. No regression claim is made for the returning-user dashboard beyond the automated tests and build sizes above.
7. **Halal coverage is inherently limited.** No `verified_halal` establishments are sourced; OSM `diet:halal=yes` coverage is sparse and community-reported. Strict Halal mode in place mode can often return zero results — the UI explains this and offers JAKIM/Google Maps fallbacks rather than lowering the bar.
8. **Geolocation quality.** GPS accuracy depends on device/browser; inaccurate fixes (>~1 km) are flagged in UI copy. Only coarse 2-dp coordinates are stored and sent.
9. **Data is a curated guide, not an authority.** Dish prices are estimates; halal guidance describes typical recipes and excludes variable dishes from strict mode; descriptions and translations are simplified and may need native-speaker polish. Corrections are welcome via issue templates.
10. **Photo coverage.** 83 of 203 dishes have accepted Wikimedia Commons photos; the other 120 deliberately use the original fallback illustration.
11. **Dev-only npm advisories.** 4 moderate advisories remain in the build toolchain (`glob`/`minimatch`); runtime dependencies have 0 vulnerabilities. Not forced because of the breaking workbox-build downgrade.
12. **PWA install prompts on physical Android/iOS devices** were not tested; offline behaviour was verified in Playwright with real service worker registration.
13. **Legacy `/peta` map page** remains on its v0.1 interaction model (explicit search, default 2000 m radius, local dish fallback) now using the single Overpass endpoint; it is secondary under “More” and was not redesigned in v0.2.
14. **Visual review** of all 19 new screenshots by the owner is still pending; automated dimension and overflow checks passed.

Historical baseline (v0.1.0-rc.1, published): 166 dishes, 83 photos + 83 fallbacks, 122 Vitest tests / 9 files, 31 Playwright tests, Lighthouse 96–100, 236/236 sources, live at <https://v3xxxx.github.io/danexlab-makanapamy/>. Legacy v0.1 report details are preserved in git history of this file at commit `a8d9b5b`.

## 11. Reproduce this report

```bash
npm ci
npm run verify
node scripts/verify-sources.mjs --offline
node scripts/verify-sources.mjs
npm run smoke:live
E2E_REUSE_SERVER=0 npx playwright test --reporter=line
npm run screenshots:before
npm run screenshots
node scripts/lighthouse.mjs --no-build
npm audit --omit=dev
npm audit
```

Raw Lighthouse JSON, verify logs and smoke output from this run are kept in gitignored local folders (`docs_dev/`, temp logs) for inspection.
