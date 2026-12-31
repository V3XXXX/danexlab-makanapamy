# Changelog

All notable changes to MakanApaMY (DanexLab Experiment 001). Dates are Malaysia time (2026-12-31).

## [0.2.0] — 2026-12-31 — LOCAL RELEASE CANDIDATE (not yet published)

Status: verified locally on branch `feature/v0.2-location-first`; **not pushed, merged, tagged or deployed**. The public site continues to serve `v0.1.0-rc.1`. Publication requires explicit owner approval.

### Added

- **Location-first onboarding**: two-step first-visit flow — “Kau dekat mana sekarang?” (current location via explicit click, manual list of ~47 Malaysian towns, or continue without) then “Pilihan makanan kau?” (Halal / Non-Halal / Semua, never preselected). Completion stored at `onboarding.v2`.
- **Location library** (`src/lib/location.ts`, `src/data/locations.ts`): coarse coordinates rounded to 2 decimal places, manual towns, explicit Nominatim reverse geocoding (cached 30 days, no autocomplete, identifying User-Agent) and full geolocation error handling (denied, timeout, unavailable, unsupported, inaccurate).
- **Dietary preference and Halal guidance** (`src/lib/halal.ts`, `Food.cuisine`, `Food.halalGuidance`): hard filters that are never relaxed; variable-recipe dishes excluded from strict Halal; explicit opt-in for community-reported OSM halal tags; `verified_halal` / `reported_halal` / `non_halal` / `unknown` establishment statuses; JAKIM directory link and honest insufficiency explainer.
- **Two recommendation modes on a simplified homepage**: A “Nak makan apa?” (dish) and B “Nak makan dekat mana?” (place), single primary CTA “Pilih makanan aku”, budget bands (Bawah RM5 / RM5–RM10 / RM10–RM20 / RM20–RM40 / Bebas), radius 1/3/5/10 km, cuisine discovery chips, advanced filters and weather collapsed inside `<details>`, and one-tap relaxation on empty states.
- **Place discovery** (`src/lib/placeRecommend.ts`, rewritten `src/lib/places.ts`, `src/components/EstablishmentCard.tsx`): real restaurants, fast food, cafés, food courts, hawker stalls, ice-cream shops, bakeries and pastry/confectionery shops from a single Overpass endpoint with bounded queries, brand recognition only from actual OSM tags, approximate Haversine distance (≈), sorting (Recommended / Nearest / Cuisine / Dietary), local kind/cuisine filters, caching and stale-cache disclosure.
- **Nearby page** (`/berdekatan`): explicit search, radius selector, changeable location, live/cache/error source indicator, save places locally (`savedPlaces.v2`), directions (Google Maps, Waze, OpenStreetMap URLs), Google Maps search and refresh.
- **Settings page** (`/tetapan`): location, dietary preference and reported-halal opt-in, clear saved dishes / clear saved places, reset onboarding with confirmation, privacy explanation.
- **Official Google Maps URL helpers** (`src/lib/mapsLinks.ts`): documented keyless search and destination-only directions URLs using coarse coordinates, with `Malaysia` fallback when no location is stored. No embedded map, no unofficial endpoints, no API key.
- **Google Places adapter placeholder** (`src/lib/placeProviders.ts`): `GOOGLE_PLACES_ENABLED = false` by default; no key, no billing, no network request. Enabling requires owner approval and conflicts with the RM0 rule.
- **Catalogue expansion to 203 dishes / 15 cuisines**: 37 new international, fast-food, café, bakery, dessert and vegetarian dishes with bilingual copy, sources, halal guidance and cuisine tags; 83 Commons photos + 120 fallback illustrations.
- **Navigation redesign**: four primary destinations (Home, Explore, Nearby, Saved) with mobile bottom nav; Map, Passport, About and Settings under a secondary “More” menu; header location chip; old routes preserved.
- **New tests and tooling**: unit tests for halal guidance, location, place recommendation, maps links; integration test for Nearby; Playwright specs for onboarding and the v0.2 flows; `scripts/smoke-v02.mjs` bounded live API smoke; `scripts/screenshots-before.mjs` live baseline capture; expanded data audit for cuisines and halal guidance.

### Changed

- `RecommendationFilters` now includes required `dietaryPreference`, plus `allowReportedHalal`, `cuisine` and `budgetMin`; dietary preference is a hard filter, budget relax resets both bounds.
- Overpass client now uses a **single endpoint** (`https://overpass-api.de/api/interpreter`) with no mirror rotation; the expanded query covers food/drink amenities and bakery-related shops.
- Service worker and production Content Security Policy: network-only rules and `connect-src` now cover only Open-Meteo, `overpass-api.de` and `nominatim.openstreetmap.org`; removed kumi.systems and maps.mail.ru mirrors.
- Homepage no longer shows stats/catalogue/passport/map clutter; primary action is the single recommendation CTA.
- Vitest suite updated to **14 files / 172 tests**; Playwright suite updated to **57 tests** (51 desktop + 6 mobile).
- Version metadata bumped to `0.2.0`.
- Recommended dish result card shows dietary/halal guidance, location-aware Google Maps search, budget-appropriate disclaimers and honest price estimates; establishment cards never claim recipe prices.

### Preserved

- Existing routes `/katalog`, `/peta`, `/simpanan`, `/pasport`, `/tentang`; catalogue, Leaflet map, favourites, Food Passport, share cards, bilingual MS/EN, light/dark/system theme, Open-Meteo weather with manual fallback, offline PWA shell, accessibility and reduced-motion support.
- RM0 non-negotiables: no accounts, no analytics, no API keys, no runtime AI, no secrets, no invented facts.

### Known gaps in this local candidate

- Google Places API is intentionally not implemented (disabled placeholder only; requires owner approval and billing, contrary to RM0).
- Automated E2E and screenshots use deterministic API fixtures; a separate bounded live smoke (`npm run smoke:live`) verifies real Open-Meteo, Nominatim, Overpass and source reachability.
- Lighthouse was run against a fresh profile (onboarding gate first paint), not against a seeded returning-user home.
- No push, CI run, Pages deployment or live smoke of v0.2.0 has happened yet.

## [0.1.0-rc.1] — 2026-12-31 — PUBLISHED BASELINE

- Initial public release candidate: 166 Malaysian dishes, 83 licensed Wikimedia Commons photos + 83 fallbacks, deterministic recommendation engine, six modes, weather, catalogue, Leaflet map with Overpass, favourites, Food Passport, share cards, bilingual MS/EN, PWA offline support.
- 122 Vitest tests across 9 files, 31 Playwright E2E tests, axe 0 serious/critical, Lighthouse mobile 96/100/100/100, 236/236 source URLs reachable, `npm audit --omit=dev` 0 vulnerabilities.
- Published at <https://github.com/V3XXXX/danexlab-makanapamy> and deployed to <https://v3xxxx.github.io/danexlab-makanapamy/> after explicit owner approval; tag `v0.1.0-rc.1` at commit `a8d9b5b`.
