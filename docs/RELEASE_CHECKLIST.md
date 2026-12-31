# Release Checklist — MakanApaMY v0.2.0 (Public Beta)

Release: **v0.2.0 — Public Beta** (DanexLab Experiment 001 · RM0 · creator and maintainer: Danish Asyraf)
Date: **2026-12-31**
Branch: `feature/v0.2-location-first` merged into `main` (previous tag `v0.1.0-rc.1` at `a8d9b5b`)
Public repository: <https://github.com/V3XXXX/danexlab-makanapamy>
Live app: <https://v3xxxx.github.io/danexlab-makanapamy/>

This checklist is completed with **real local command outputs** and post-publication evidence recorded on 2026-12-31. Sections 1–9 cover the release verification; Section 10 records the owner-approved publication steps and their status; Section 11 records post-deploy verification.

## 1. Scope and guardrails

- [x] RM0 only: free models/APIs and static hosting; no paid API, API key, billing account, account sign-up, analytics, runtime AI or scraping.
- [x] Google Places disabled by default (`GOOGLE_PLACES_ENABLED = false`); no key, no billing, no network call. Official keyless Google Maps URLs only (`/maps/search/?api=1`, `/maps/dir/?api=1`).
- [x] Single Overpass endpoint (`overpass-api.de`), no mirror rotation; Nominatim used only after explicit GPS click with rounded coordinates and identifying User-Agent.
- [x] Publication (push, merge to `main`, tag `v0.2.0`, CI, Pages deploy, GitHub Release) was performed only after explicit owner approval on 2026-12-31, using non-force git commands; v0.1.0-rc.1 tag untouched.
- [x] No secrets, `.env` files, tokens, personal emails or machine-specific paths in tracked files (`npm run audit:repo`).
- [x] Honest data: no invented halal certification, ratings, menus, opening hours, `open now`, nutrition or establishment prices; OSM `diet:halal=yes` shown only as community-reported, never JAKIM-verified.
- [x] AI-assisted development disclosed in README, About page, `docs/AI_DISCLOSURE.md` and CHANGELOG.
- [x] `docs_dev/`, `dist/`, `test-results/`, `playwright-report/` are gitignored.

## 2. Content and data

- [x] Catalogue expanded to **203 dishes**: 166 baseline dishes preserved + 37 international / fast-food / café / bakery / dessert / vegetarian dishes; **15 cuisines**; all 16 states/federal territories associated.
- [x] Variable-recipe dishes (20) carry `halalGuidance: 'variable'` and are excluded from strict Halal mode; 21 dishes `contains_non_halal`; 162 `no_non_halal_ingredients`.
- [x] Every dish has ≥1 reference: 286 references across 272 unique URLs, all live-checked 2xx/3xx after fixing one new 404 (`Penyet` → `Ayam penyet`).
- [x] 83 Wikimedia Commons photos with accepted free licences; 120 fallback illustrations; `docs/CREDITS.md` and `docs/LICENCE_INVENTORY.md` current.
- [x] Fonts self-hosted under SIL OFL 1.1 with licence texts.

Evidence:

```text
$ npm run audit:data
audit:data passed
  dishes: 203 (83 with Wikimedia Commons photos, 120 with the original fallback illustration)
  states/FTs associated with at least one dish: 16/16 (+ nationwide dishes); with a state-primary dish: 15/16
  categories: nasi=29, mi=33, lauk=47, roti=19, sup=6, snek=23, kuih=19, pencuci_mulut=16, minuman=11
  halal guidance: no_non_halal_ingredients=162, contains_non_halal=21, variable=20

$ npm run audit:images
audit:images passed
  photos: 83 WebP files (960×720), total 5.67 MB, avg 70 KB, largest yong-tau-foo.webp 178 KB
  fallbacks: 120 dishes use public/food/fallback.svg
  orphan images: 0; docs/CREDITS.md lists all 83 photo credits

$ node scripts/verify-sources.mjs --offline
Sources schema: 203 dishes, 286 references, 272 unique URLs
Sources schema: OK

$ node scripts/verify-sources.mjs
Live reachability: 272/272 unique source URLs responded with HTTP 2xx/3xx
Source URLs: OK
```

## 3. Build, type and unit/integration tests

- [x] TypeScript strict project check passes.
- [x] ESLint passes with zero warnings.
- [x] **174 Vitest unit + integration tests pass across 14 files** after the final corrections (in-memory precise distance, Nearby progressive reveal, JAKIM fallback, exact Google Maps destinations, dedicated mapsLinks tests).
- [x] Production build succeeds with relative asset paths and generates the custom service worker.
- [x] All audits pass.

Evidence:

```text
$ npm run verify
> tsc -b --pretty false
> eslint . --max-warnings 0
Test Files  14 passed (14)
     Tests  174 passed (174)
Duration 15.49s
vite build — passed
PWA v2.0.0 — injectManifest
precache  123 entries (7122.48 KiB)
files generated: dist/sw.js
audit:data passed
audit:images passed
audit:licences passed
audit:repo passed
```

## 4. End-to-end, responsive, accessibility and offline QA

- [x] Playwright E2E against production build at `/danexlab-makanapamy/`: **57 passed** (51 desktop + 6 mobile), 0 failed, 2.3 min — rerun after the final corrections, including precise-distance (≈40 m from in-memory origin, no precise coords in LocalStorage), exact unrounded Google Maps destinations, Halal non-certification disclaimer and JAKIM fallback assertions.
- [x] First-visit onboarding: step 1 location (current / manual list / continue without), step 2 dietary preference (no preselection), no geolocation before click, GPS rounded to 2 dp, denied/timeout handling, persistence and reload.
- [x] Dietary hard filters never relaxed: Halal (`no_non_halal_ingredients`; opt-in adds reported tags only), Non-Halal (`contains_non_halal` only), All; opt-in resets when leaving Halal. Halal-mode Google Maps search links carry the explicit “not official halal certification” disclaimer (E2E asserted); generic fallback queries never contain a halal claim.
- [x] Budget bands, cuisine chips, radius options, mode switching resets stale results, empty-state relax shows the relaxed result immediately.
- [x] Place mode and `/berdekatan`: single endpoint POST with `(around:3000,3.14,101.69)`, real OSM tags only, brand from tags, ≈ distance, unknown menu price note, official Google Maps/Waze/OSM links with exact unrounded public establishment destinations (E2E asserted), user precise GPS never in links or storage, Halal strict empty + JAKIM/Google fallback + non-certification disclaimer + opt-in reported only, Non-Halal only explicit, failure/empty/offline/stale-cache labelled, save persistence, radius/location invalidation, manual retry (1→2 calls).
- [x] Settings (`/tetapan`): dietary change, opt-in reset, location change to George Town, clear saved dishes/places, reset onboarding with confirmation.
- [x] Old routes (`#/katalog`, `#/peta`, `#/simpanan`, `#/pasport`, `#/tentang`) and new routes (`#/berdekatan`, `#/tetapan`) render; 4 primary nav + bottom nav + secondary More menu.
- [x] Offline: real service worker at subpath scope, precache >100 entries, offline deep routes render, offline `/berdekatan` shows error and no results (no stale-as-live).
- [x] axe scans: **0 serious/critical violations** across desktop home, catalogue, nearby, favourites, passport, settings, about, 404, map, English home, dish detail dialog, first-visit onboarding steps and Halal opt-in, plus mobile home, nearby, settings and open menu.
- [x] Keyboard-only roll → detail dialog → focus trap → Escape restores focus; mobile menu Escape restores focus.
- [x] No horizontal overflow at 390×844 or 1440×900 across routes.

Evidence:

```text
$ npm run test:e2e
...
57 passed (2.4m)
```

## 5. Live API smoke (bounded)

- [x] Open-Meteo forecast with rounded KL coords: HTTP 200.
- [x] Nominatim reverse geocode with rounded coords + identifying User-Agent: HTTP 200.
- [x] Overpass single-endpoint bounded query: HTTP 200 with elements.
- [x] Official Google Maps URL format (search + directions, no key/origin): PASS.
- [x] New dish source URLs reachable: 37/37.
- [x] Exact production 3 km Overpass query via `npm run check:live-nearby`: 3 single-endpoint POSTs, 35 s apart (KL, Petaling Jaya, Kuala Terengganu), all HTTP 200 → 60 named places each (120/120/97 raw elements); `--offline` re-parse made 0 extra requests.
- [x] Google Maps search + directions URLs validated for 9 actual returned places (3 per location, 9/9 OK after final corrections): directions destinations preserve the original public OSM coordinates unrounded (destination = parsed = raw OSM element coords), search fallbacks remain coarse 2-dp; first KL link pair returned HTTP 200 on HEAD.
- [ ] Clicking through the live query inside the production browser UI on a real mobile network and tapping Google Maps links on a physical device — **NOT TESTED** in this local run.

Evidence:

```text
$ npm run smoke:live
[PASS] Open-Meteo forecast (KL, rounded coords): HTTP 200, temp 27.2°C, code 53, humidity 87%
[PASS] Nominatim reverse geocode (3.14, 101.69): HTTP 200, label "Bukit Bintang", state "n/a"
[PASS] Overpass bounded query (around 400 m, KL centre): HTTP 200, 6 element(s) returned (sample: Restoran Heritage One Station)
[PASS] Official Google Maps URL format (search + directions): ...
[PASS] New dish source URLs reachable: 37/37 reachable across 37 new dishes
Smoke summary: 5/5 passed
```

## 6. Screenshots and Lighthouse

- [x] 3 baseline captures of live v0.1.0-rc.1 home at 390/768/1440.
- [x] 19 v0.2.0 app screenshots from production build (desktop 1440×900, tablet 768×1024, mobile 390×844; home, dish result, place result, nearby, settings, onboarding, catalogue, map, passport, about).
- [x] 1280×640 social preview regenerated with self-hosted brand fonts, mark and licensed photo; Sharp dimension assertion passed.
- [x] 12 final-review **full-page** screenshots covering the 11 requested states + mobile viewport companion in `docs/screenshots/final-review/` (Nearby/Halal/Non-Halal/fast-food/fallback states use recorded live Overpass responses).
- [x] 15 post-deployment **live production** captures in `docs/screenshots/live-v0.2/` (9 desktop 1440×900, 6 mobile 390×844 @2x) from the public site with a real Overpass request.
- [x] Lighthouse mobile on production subpath: fresh-profile `/` **100 / 100 / 100 / 100**; seeded returning-user home **86 / 100 / 100 / 100** (TBT 570 ms, CLS 0.036); seeded returning-user `/berdekatan` **90 / 100 / 100 / 100** (TBT 410 ms, CLS 0.047 after eagerly bundling `NearbyPage`).
- [x] Visual review performed during final review; two issues fixed (Nearby card wall → progressive reveal; capture scroll/sticky-header artifact).
- [ ] Upload updated `docs/social-preview.png` to GitHub repository social preview — manual owner web-UI step remaining.

Evidence:

```text
$ node scripts/lighthouse.mjs --no-build
[fresh-home]      P 100  A 100  BP 100  SEO 100 | FCP 1.1 s  LCP 1.1 s  TBT 50 ms   CLS 0.028  SI 1.1 s
[returning-home]  P  86  A 100  BP 100  SEO 100 | FCP 0.8 s  LCP 0.8 s  TBT 570 ms  CLS 0.036  SI 0.9 s
[returning-nearby] P 90  A 100  BP 100  SEO 100 | FCP 0.8 s  LCP 0.8 s  TBT 410 ms  CLS 0.047  SI 0.8 s
```

Full reports: `docs_dev/lighthouse/lighthouse-<scenario>.{json,html}` (gitignored).

## 7. Dependency security

- [x] `npm audit --omit=dev`: 0 vulnerabilities.
- [x] `npm audit`: 4 moderate, 0 high, 0 critical — all dev-only through `vite-plugin-pwa` → `workbox-build` → `glob`/`minimatch`; documented in `docs/QA_REPORT.md`.
- [x] No high/critical findings; no forced breaking downgrade.

## 8. Documentation and checkpoints

- [x] `README.md` updated for v0.2.0 Public Beta status, features, privacy, honest data/Halal rules, scripts, test evidence, screenshots, limitations.
- [x] `CHANGELOG.md` updated (v0.2.0 Public Beta + v0.1.0-rc.1 baseline).
- [x] `AGENTS.md` updated (mission, non-negotiables incl. RM0/no Google Places billing, map, commands).
- [x] `docs/ARCHITECTURE.md` updated (routes, data model, halal/place engines, single endpoint, Nominatim, Google Maps URLs, CSP, PWA, risks, in-memory precise distance, Nearby eager bundle + progressive reveal, Halal Google Maps disclaimer).
- [x] `docs/QA_REPORT.md` rewritten with real v0.2.0 evidence, final pre-release corrections and §12 post-deployment verification (including 37/37 production browser checks and 8/8 service-worker upgrade checks).
- [x] `docs/RELEASE_CHECKLIST.md` (this file) completed with local and post-publication evidence.
- [x] `docs/CREDITS.md`, `docs/LICENCE_INVENTORY.md` regenerated.
- [x] `docs/REPO_METADATA.md` updated with the applied GitHub description, homepage, topics and visibility.
- [x] `docs/RELEASE_NOTES_v0.2.0.md` created and used as the GitHub Release notes.
- [x] `docs_dev/task_plan.md`, `progress.md`, `findings.md` updated with v0.2 decisions, publication evidence and errors fixed.
- [x] `package.json` + `package-lock.json` version `0.2.0`; scripts `smoke:live`, `screenshots:before`, `check:live-nearby`, `screenshots:review` added.

## 9. Git hygiene and publication

- [x] Corrections committed on `feature/v0.2-location-first`: `ae6c1ee` (`fix: preserve exact establishment coordinates in Google Maps directions and clarify halal-mode Google Maps disclaimers`).
- [x] Release positioning/docs commit `215a45c` (`docs: announce v0.2.0 Public Beta release positioning and owner-approved publication status`).
- [x] `feature/v0.2-location-first` pushed to origin; fast-forward merged into `main`; `main` pushed (no force push, no history rewrite).
- [x] Annotated tag `v0.2.0` created at `215a45c` and pushed; `v0.1.0-rc.1` at `a8d9b5b` untouched.
- [x] Post-publication documentation/screenshots/evidence commit on `main`; `npm run audit:repo` re-run after commit (0 findings; see `docs_dev/progress.md` for the recorded run).
- [x] Public repository contains no secrets, private data or machine-specific paths.

## 10. Owner-approved publication and deployment — DONE (2026-12-31)

- [x] Owner reviewed the v0.2.0 candidate and approved publication after the final corrections passed verification.
- [x] GitHub Actions CI passed on `main` at `215a45c`: [run 52941823749](https://github.com/V3XXXX/danexlab-makanapamy/actions/runs/52941823749) — success (verify, 174 Vitest, build, audits, 57 Playwright E2E, upload build).
- [x] **Actions → Deploy to GitHub Pages → Run workflow** (`workflow_dispatch`): [run 52941839376](https://github.com/V3XXXX/danexlab-makanapamy/actions/runs/52941839376) — success; deployed from `215a45c`.
- [x] Live app verified at <https://v3xxxx.github.io/danexlab-makanapamy/>: HTTP 200, production CSP meta, `sw.js` and `manifest.webmanifest` 200; assets match the verified build.
- [x] Post-deploy live smoke: **37/37 production browser checks passed**; service-worker upgrade v0.1.0-rc.1 → v0.2.0 **8/8 passed**; bounded `npm run smoke:live` **5/5 passed**; 15 live desktop/mobile captures saved in `docs/screenshots/live-v0.2/`.
- [x] GitHub Release **v0.2.0 — Public Beta** created at <https://github.com/V3XXXX/danexlab-makanapamy/releases/tag/v0.2.0> (latest, published 2026-12-31T09:54:26Z).
- [x] Repository metadata updated via `gh repo edit`: description, homepage and 19 topics.
- [ ] Upload updated `docs/social-preview.png` to GitHub repository social preview (manual web-UI step for the owner).
- [ ] Optional future work: physical Android/iOS device checks and Firefox/Safari coverage; enable Google Places only if the owner explicitly changes the RM0 rule and approves paid billing; further TBT optimisation of the seeded returning-user home (570 ms).

## 11. Post-deploy verification summary

| Check | Result |
| --- | --- |
| Live URL | <https://v3xxxx.github.io/danexlab-makanapamy/> — HTTP 200 |
| CI / deployment | CI run 52941823749 success; Pages run 52941839376 success |
| CSP / manifest / SW | CSP meta present (350 chars); manifest 200; `sw.js` 200, 33,505 bytes with v0.2 precache entry |
| First-time onboarding | Step 1 location + step 2 dietary, no preselection; coarse 2-dp storage; no precise coordinates stored |
| Returning user | Reload skips onboarding; location chip shows Kuala Lumpur |
| Dietary preference | Halal / Non-Halal / All hard filters verified; Halal opt-in hidden outside Halal; Google Maps non-certification disclaimer shown |
| Nearby discovery | 1 real Overpass POST → 60 places within 3 km; 12 initial cards; progressive reveal; fast-food filter from cached response; honest empty states for strict Halal / Non-Halal |
| Google Maps links | First live place directions exact `3.1404499,101.6935743`; search keyless/coarse/around-place; both HEAD HTTP 200 |
| Offline | `#/katalog` reloaded offline from SW cache showing 24 of 203 dishes, same as online |
| Mobile responsiveness | 390×844: 0 px horizontal overflow on home, open menu, Nearby, catalogue, settings, onboarding |
| Console / network | 0 console errors, 0 page errors; 2 expected `net::ERR_ABORTED` on offline toggle/reload (weather fetch + italic font), no HTTP 4xx/5xx |
| v0.1 → v0.2 SW upgrade | 8/8 checks: old SW controlling → new SW waiting + update prompt → reload into v0.2 → old cache cleaned → offline reload works |
| Live API smoke | 5/5 passed after publication |
| Screenshots | `docs/screenshots/live-v0.2/` — 15 live captures (desktop + mobile) |
| Rollback | Not needed; no critical production regression found |

Publication status: **v0.2.0 Public Beta is LIVE** at <https://v3xxxx.github.io/danexlab-makanapamy/>. GitHub Pages remains manual-dispatch only; pushes never auto-deploy.
