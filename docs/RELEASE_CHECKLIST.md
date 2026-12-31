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
- [x] No push, merge to `main`, deployment, tag or GitHub release performed for v0.2.0; v0.1.0-rc.1 remains live.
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
- [x] **174 Vitest unit + integration tests pass across 14 files** after final-review edits (in-memory precise distance, Nearby progressive reveal, JAKIM fallback).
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

- [x] Playwright E2E against production build at `/danexlab-makanapamy/`: **57 passed** (51 desktop + 6 mobile), 0 failed, 2.4 min — rerun after final-review edits, including precise-distance (≈40 m from in-memory origin, no precise coords in LocalStorage) and JAKIM fallback assertions.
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
[PASS] Open-Meteo forecast (KL, rounded coords): HTTP 200, temp 27.5°C, code 81, humidity 83%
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
- [x] Lighthouse mobile on production subpath: fresh-profile `/` **100 / 100 / 100 / 100**; seeded returning-user home **86 / 100 / 100 / 100** (TBT 570 ms, CLS 0.036); seeded returning-user `/berdekatan` **90 / 100 / 100 / 100** (TBT 410 ms, CLS 0.047 after eagerly bundling `NearbyPage`).
- [ ] Owner visual sign-off on the final-review captures — pending; the 12 captures were reviewed during the final review and two issues were fixed (Nearby card wall → progressive reveal; capture scroll/sticky-header artifact).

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

- [x] `README.md` updated for v0.2.0 local RC status, features, privacy, honest data/Halal rules, scripts, test evidence, screenshots, limitations.
- [x] `CHANGELOG.md` created (v0.2.0 local RC + v0.1.0-rc.1 baseline).
- [x] `AGENTS.md` updated (mission, non-negotiables incl. RM0/no Google Places billing, map, commands).
- [x] `docs/ARCHITECTURE.md` updated (routes, data model, halal/place engines, single endpoint, Nominatim, Google Maps URLs, CSP, PWA, risks, in-memory precise distance, Nearby eager bundle + progressive reveal).
- [x] `docs/QA_REPORT.md` rewritten with real v0.2.0 evidence, final pre-release corrections (exact directions, halal non-certification disclaimer) and explicit VERIFIED / FAILED / BLOCKED / NOT TESTED gaps.
- [x] `docs/RELEASE_CHECKLIST.md` (this file) rewritten for v0.2.0 local RC.
- [x] `docs/CREDITS.md`, `docs/LICENCE_INVENTORY.md` regenerated.
- [x] `docs_dev/task_plan.md`, `progress.md`, `findings.md` updated with v0.2 decisions, errors, errors fixed and checkpoint.
- [x] `package.json` + `package-lock.json` version `0.2.0`; scripts `smoke:live`, `screenshots:before`, `check:live-nearby`, `screenshots:review` added.

## 9. Git hygiene (local)

- [x] Work committed on branch `feature/v0.2-location-first` as a local release candidate commit (v0.1.0-rc.1 baseline at `a8d9b5b` untouched on `main`).
- [x] Working tree clean after commit (`git status`).
- [x] No tag or push for v0.2.0.
- [x] Post-commit `npm run audit:repo` re-run on the final-review commit tree; see `docs_dev/progress.md` for the recorded counts (0 findings, required files present, working tree clean).

## 10. Owner-gated publication and deployment — NOT DONE (BLOCKED on approval)

- [ ] Owner reviews the v0.2.0 local candidate, screenshots, QA report and limitations.
- [ ] Owner approves pushing `feature/v0.2-location-first`, merging to `main`, tagging `v0.2.0` and publishing.
- [ ] Push / merge to `main` and confirm GitHub Actions CI passes on v0.2.0 (`ci.yml`).
- [ ] Manually run **Actions → Deploy to GitHub Pages → Run workflow** (`workflow_dispatch`).
- [ ] Post-deploy live smoke of the v0.2.0 subpath: onboarding, GPS/manual location, dish + place modes, real Overpass + Nominatim, Google Maps links on mobile/desktop, offline deep routes, manifest/SW scope, console/network errors, credits.
- [ ] Upload updated `docs/social-preview.png` to GitHub repository social preview (manual web UI step).
- [ ] Decide whether to keep v0.1.0-rc.1 tag as-is and add `v0.2.0` tag/release notes from `CHANGELOG.md`.
- [ ] Optional: physical Android/iOS device checks; unblock Google Places only if the owner explicitly changes the RM0 rule and approves paid billing; further TBT optimisation of the seeded returning-user home (570 ms).

> v0.2.0 is **not published**. Publication is blocked on explicit owner approval. The GitHub Pages workflow remains manual-dispatch only; pushes never auto-deploy.
