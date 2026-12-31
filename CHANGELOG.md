# Changelog

All notable changes to MakanApaMY (DanexLab Experiment 001). Dates are Malaysia time (2026-12-31).

## [0.2.0] — 2026-12-31 — PUBLIC BETA (published)

Status: **v0.2.0 Public Beta**, DanexLab Experiment 001, created and maintained by Danish Asyraf, operating cost RM0. Published with explicit owner approval on 2026-12-31 at <https://v3xxxx.github.io/danexlab-makanapamy/> (annotated tag `v0.2.0`, release commit `215a45c`; GitHub Release <https://github.com/V3XXXX/danexlab-makanapamy/releases/tag/v0.2.0>). Google Places API remains disabled (`GOOGLE_PLACES_ENABLED = false`); no paid APIs, billing, subscriptions or keys exist.

### Added

- **Location-first onboarding**: two-step first-visit flow — “Kau dekat mana sekarang?” (current location via explicit click, manual list of ~47 Malaysian towns, or continue without) then “Pilihan makanan kau?” (Halal / Non-Halal / Semua, never preselected). Completion stored at `onboarding.v2`.
- **Location library** (`src/lib/location.ts`, `src/data/locations.ts`): coarse coordinates rounded to 2 decimal places, manual towns, explicit Nominatim reverse geocoding (cached 30 days, no autocomplete, identifying User-Agent) and full geolocation error handling (denied, timeout, unavailable, unsupported, inaccurate).
- **Dietary preference and Halal guidance** (`src/lib/halal.ts`, `Food.cuisine`, `Food.halalGuidance`): hard filters that are never relaxed; variable-recipe dishes excluded from strict Halal; explicit opt-in for community-reported OSM halal tags; `verified_halal` / `reported_halal` / `non_halal` / `unknown` establishment statuses; JAKIM directory link and honest insufficiency explainer.
- **Two recommendation modes on a simplified homepage**: A “Nak makan apa?” (dish) and B “Nak makan dekat mana?” (place), single primary CTA “Pilih makanan aku”, budget bands (Bawah RM5 / RM5–RM10 / RM10–RM20 / RM20–RM40 / Bebas), radius 1/3/5/10 km, cuisine discovery chips, advanced filters and weather collapsed inside `<details>`, and one-tap relaxation on empty states.
- **Place discovery** (`src/lib/placeRecommend.ts`, rewritten `src/lib/places.ts`, `src/components/EstablishmentCard.tsx`): real restaurants, fast food, cafés, food courts, hawker stalls, ice-cream shops, bakeries and pastry/confectionery shops from a single Overpass endpoint with bounded queries, brand recognition only from actual OSM tags, approximate Haversine distance (≈), sorting (Recommended / Nearest / Cuisine / Dietary), local kind/cuisine filters, caching and stale-cache disclosure.
- **Nearby page** (`/berdekatan`): explicit search, radius selector, changeable location, live/cache/error source indicator, save places locally (`savedPlaces.v2`), directions (Google Maps, Waze, OpenStreetMap URLs), Google Maps search and refresh.
- **Settings page** (`/tetapan`): location, dietary preference and reported-halal opt-in, clear saved dishes / clear saved places, reset onboarding with confirmation, privacy explanation.
- **Official Google Maps URL helpers** (`src/lib/mapsLinks.ts`): documented keyless search and destination-only directions URLs. Search queries use coarse 2-dp coordinates around a user/place with `Malaysia` fallback when no location is stored; directions preserve the public establishment's original OpenStreetMap coordinates (not rounded) as the destination. No embedded map, no unofficial endpoints, no API key.
- **Google Places adapter placeholder** (`src/lib/placeProviders.ts`): `GOOGLE_PLACES_ENABLED = false` by default; no key, no billing, no network request. Enabling requires owner approval and conflicts with the RM0 rule.
- **Catalogue expansion to 203 dishes / 15 cuisines**: 37 new international, fast-food, café, bakery, dessert and vegetarian dishes with bilingual copy, sources, halal guidance and cuisine tags; 83 Commons photos + 120 fallback illustrations.
- **Navigation redesign**: four primary destinations (Home, Explore, Nearby, Saved) with mobile bottom nav; Map, Passport, About and Settings under a secondary “More” menu; header location chip; old routes preserved.
- **New tests and tooling**: unit tests for halal guidance, location, place recommendation, maps links; integration test for Nearby; Playwright specs for onboarding and the v0.2 flows; `scripts/smoke-v02.mjs` bounded live API smoke; `scripts/screenshots-before.mjs` live baseline capture; expanded data audit for cuisines and halal guidance.

### Changed

- `RecommendationFilters` now includes required `dietaryPreference`, plus `allowReportedHalal`, `cuisine` and `budgetMin`; dietary preference is a hard filter, budget relax resets both bounds.
- Overpass client now uses a **single endpoint** (`https://overpass-api.de/api/interpreter`) with no mirror rotation; the expanded query covers food/drink amenities and bakery-related shops.
- Service worker and production Content Security Policy: network-only rules and `connect-src` now cover only Open-Meteo, `overpass-api.de` and `nominatim.openstreetmap.org`; removed kumi.systems and maps.mail.ru mirrors.
- Homepage no longer shows stats/catalogue/passport/map clutter; primary action is the single recommendation CTA.
- Vitest suite updated to **14 files / 174 tests**; Playwright suite updated to **57 tests** (51 desktop + 6 mobile).
- Version metadata bumped to `0.2.0`.
- Recommended dish result card shows dietary/halal guidance, location-aware Google Maps search, budget-appropriate disclaimers and honest price estimates; establishment cards never claim recipe prices.

### Preserved

- Existing routes `/katalog`, `/peta`, `/simpanan`, `/pasport`, `/tentang`; catalogue, Leaflet map, favourites, Food Passport, share cards, bilingual MS/EN, light/dark/system theme, Open-Meteo weather with manual fallback, offline PWA shell, accessibility and reduced-motion support.
- RM0 non-negotiables: no accounts, no analytics, no API keys, no runtime AI, no secrets, no invented facts.

### Final pre-release review fixes (2026-12-31)

- **Precise in-memory distance**: a fresh GPS fix's precise coordinates stay only in React state (`AppContext.preciseCoords`) and are used by `withPreciseDistances()` for approximate nearby distance display/sorting; storage, Nominatim, Overpass queries, cache keys and Google Maps search queries remain 2-dp coarse; establishment directions use the original public OSM coordinates (see final corrections below). Cleared on manual selection, clearing location, onboarding reset or reload. New unit + E2E coverage.
- **Nearby progressive reveal**: `/berdekatan` reveals 12 results at a time with a bilingual “Show more” / “Tunjuk lebih banyak” control instead of rendering all 60 returned places at once; new integration test.
- **Strict Halal empty state**: added an explicit JAKIM portal note and `halal.gov.my` link alongside the existing explanation, radius expansion, community-reported OSM opt-in and official Google Maps search fallback; E2E assertions added.
- **Nearby page eager bundle**: `NearbyPage` is imported eagerly with `HomePage` because it is a primary destination; direct `/berdekatan` loads no longer show the Suspense fallback/footer shift (seeded Lighthouse CLS 0.26 → 0.047, Performance 81 → 90).
- **Final-review tooling**: `scripts/live-nearby-check.mjs` (`npm run check:live-nearby`, with `--offline` re-parse), `scripts/screenshots-final-review.mjs` (`npm run screenshots:review`), and `scripts/lighthouse.mjs` extended to fresh-home plus seeded returning-home and returning-nearby scenarios.
- **Final-review evidence**: 57 Playwright E2E passed; 174 Vitest passed; bounded live production 3 km Overpass query succeeded for Kuala Lumpur, Petaling Jaya and Kuala Terengganu (HTTP 200, 60 named places each); 12 full-page final-review screenshots captured and reviewed.

### Final pre-release corrections — owner-approved publication (2026-12-31)

- **Exact Google Maps directions:** `buildGoogleMapsDirectionsUrl()` no longer rounds the destination; directions links preserve the establishment's original public OSM coordinates (e.g. `destination=3.133234,101.6890616`), while user GPS remains protected: only the stored coarse 2-dp location is sent to Overpass/Nominatim/Open-Meteo, search fallbacks stay coarse, and the in-memory precise fix never enters storage, URLs or API requests. Offline re-parse of the recorded live 3 km responses verified 9/9 directions destinations equal both the parsed place and original raw OSM element coordinates; the first Kuala Lumpur pair returned HTTP 200 on HEAD.
- **Google Maps ≠ halal certification:** added a bilingual `near.halalGmapsNote` disclaimer beside Google Maps search links in strict Halal mode (dish result, place error/result/empty, Nearby error/empty/list): Google Maps search results are not official halal certification and users are directed to the JAKIM portal. Fallback queries remain generic (`restoran`/`restaurant` near area), never implying halal certification.
- **Tests rerun after corrections:** unit/integration suite and Playwright E2E updated for exact establishment destinations and the halal disclaimer (57 E2E passed, 0 failed); full `npm run verify` passed.

### Publication verification (2026-12-31)

- **CI and deployment:** GitHub Actions CI run 52941823749 passed on `main` `215a45c`; manual Pages deployment run 52941839376 succeeded; live subpath returned HTTP 200 with production CSP meta and the new service worker (`sw.js`, 33,505 bytes).
- **Post-deploy production smoke:** 37/37 browser checks passed against the live site (fresh onboarding, returning user, Halal/Non-Halal/All filtering, live Overpass nearby search returning 60 places in 3 km, fast-food filter, exact unrounded Google Maps directions + HTTP 200 HEAD, strict Halal empty state with JAKIM + non-certification disclaimer, opt-in community-reported Halal, offline catalogue 24/203 from service-worker cache, mobile 390 px with zero overflow, 0 console errors, 0 page errors).
- **Service-worker upgrade v0.1.0-rc.1 → v0.2.0:** two-phase local build test passed 8/8 — old SW controlling, v0.2 SW installs as waiting with in-app update prompt, reload switches to v0.2 assets, old precache entry removed, offline reload works.
- **Post-deploy API smoke:** `npm run smoke:live` passed 5/5; repository description/topics updated; 15 live desktop/mobile captures saved in `docs/screenshots/live-v0.2/`.

### Known gaps and limitations in this Public Beta

- Google Places API is intentionally not implemented (disabled placeholder only; requires owner approval and billing, contrary to RM0).
- Automated E2E and the README screenshots use deterministic API fixtures; final-review full-page screenshots use the recorded live Overpass responses from `npm run check:live-nearby`, and a separate bounded live smoke (`npm run smoke:live`) verifies real Open-Meteo, Nominatim, Overpass and source reachability.
- Lighthouse fresh-profile entry scores 100/100/100/100; seeded returning-user home scores 86/100/100/100 (TBT 570 ms) and seeded `/berdekatan` 90/100/100/100 (TBT 410 ms, CLS 0.047). Physical devices, Firefox and Safari were not tested.
- Post-deploy smoke and service-worker upgrade were verified as above; remaining gaps: no physical-device or Firefox/Safari testing, no real-phone Google Maps tap test, social preview upload still manual, returning-user Lighthouse TBT 570 ms (Performance 86). See `docs/QA_REPORT.md` §12 and `docs/RELEASE_CHECKLIST.md`.

## [0.1.0-rc.1] — 2026-12-31 — PUBLISHED BASELINE

- Initial public release candidate: 166 Malaysian dishes, 83 licensed Wikimedia Commons photos + 83 fallbacks, deterministic recommendation engine, six modes, weather, catalogue, Leaflet map with Overpass, favourites, Food Passport, share cards, bilingual MS/EN, PWA offline support.
- 122 Vitest tests across 9 files, 31 Playwright E2E tests, axe 0 serious/critical, Lighthouse mobile 96/100/100/100, 236/236 source URLs reachable, `npm audit --omit=dev` 0 vulnerabilities.
- Published at <https://github.com/V3XXXX/danexlab-makanapamy> and deployed to <https://v3xxxx.github.io/danexlab-makanapamy/> after explicit owner approval; tag `v0.1.0-rc.1` at commit `a8d9b5b`.
