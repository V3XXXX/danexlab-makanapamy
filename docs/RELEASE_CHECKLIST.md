# Release Checklist — MakanApaMY v0.1.0-rc.1

Release candidate: **v0.1.0-rc.1** (local only)
Date: **2026-12-31**
Owner: Danish Asyraf (DanexLab)

This checklist is completed with **real local command outputs** from the release candidate. It is not a claim that the app has been published or deployed. Publication is pending explicit owner approval.

## 1. Scope and guardrails

- [x] RM0 static PWA, no paid services, no accounts, no API keys, no runtime AI.
- [x] No remote repository, push, deployment or public release performed.
- [x] No secrets, `.env` files, tokens, personal emails or machine-specific paths in tracked/public files (`npm run audit:repo`).
- [x] Creator and maintainer credited as Danish Asyraf (DanexLab); no invented stars, downloads, users, ratings or testimonials.
- [x] AI-assisted development disclosed in README, About page and `docs/AI_DISCLOSURE.md`.
- [x] `docs_dev/`, `dist/`, `test-results/`, `playwright-report/` excluded by `.gitignore` and not tracked.

## 2. Content and data

- [x] 166 unique dishes (≥100 target), bilingual Malay + English names and descriptions, all 16 states/federal territories associated.
- [x] Estimated MYR ranges labelled as estimates; no halal certification, nutrition, health or rating claims.
- [x] Every dish has ≥1 reference; 249 references across 236 unique URLs, all live-checked 2xx/3xx.
- [x] 83 Wikimedia Commons photos with accepted free licences, author and source; 83 fallback illustrations for dishes without an accepted photo.
- [x] `docs/CREDITS.md` and `docs/LICENCE_INVENTORY.md` generated and current.
- [x] Fonts self-hosted under SIL OFL 1.1 with licence texts in `public/fonts/licenses/`.

Evidence:

```text
$ node scripts/build-catalogue.mjs
Catalogue written: 166 dishes (83 with photos, 83 fallback)
States covered: 16 + nationwide

$ npm run audit:data
audit:data passed
  dishes: 166 (83 with Wikimedia Commons photos, 83 with the original fallback illustration)
  states/FTs associated with at least one dish: 16/16 (+ nationwide dishes); with a state-primary dish: 15/16
  categories: nasi=24, mi=28, lauk=39, roti=11, sup=5, snek=18, kuih=19, pencuci_mulut=12, minuman=10

$ npm run audit:images
audit:images passed
  photos: 83 WebP files (960×720), total 5.67 MB, avg 70 KB, largest yong-tau-foo.webp 178 KB
  fallbacks: 83 dishes use public/food/fallback.svg
  orphan images: 0; docs/CREDITS.md lists all 83 photo credits

$ npm run audit:licences
audit:licences passed
  npm packages inventoried: 633 (skipped 85 uninstalled platform optional packages); no missing or disallowed licences
  runtime dependencies: @fontsource-variable/plus-jakarta-sans, @fontsource-variable/space-grotesk, @fontsource/ibm-plex-mono, leaflet, lucide-react, motion, react, react-dom, react-router-dom
  font licence texts: 3; docs/LICENCE_INVENTORY.md updated

$ node scripts/verify-sources.mjs
Sources schema: 166 dishes, 249 references, 236 unique URLs
Sources schema: OK (https only, allowed Wikimedia/Wikipedia hosts, labels present, no duplicate within a dish)
Live reachability: 236/236 unique source URLs responded with HTTP 2xx/3xx
Source URLs: OK
```

## 3. Build, type and unit/integration tests

- [x] TypeScript strict project check passes.
- [x] ESLint passes with zero warnings.
- [x] 122 Vitest unit + integration tests pass (9 files).
- [x] Production build succeeds with relative asset paths and generates the custom service worker.
- [x] All audits pass.

Evidence:

```text
$ npm run verify
> tsc -b --pretty false
> eslint . --max-warnings 0
Test Files  9 passed (9)
     Tests  122 passed (122)
vite build — built in ~1.4 s
PWA v2.0.0 — injectManifest
precache  123 entries (6986.73 KiB)
files generated: dist/sw.js
audit:data passed
audit:images passed
audit:licences passed
audit:repo passed
```

## 4. End-to-end, responsive, accessibility and offline QA

- [x] Playwright E2E passes against the production build at `/danexlab-makanapamy/`: **31 passed** (28 desktop + 3 mobile), 0 failed.
- [x] Desktop 1440×900 and mobile 390×844 flows checked; no horizontal overflow.
- [x] Mobile menu opens, navigates, closes on Escape, restores focus and is touch-operable.
- [x] API failure simulation: Open-Meteo failure falls back to manual weather (Mode Cuaca obeys manual choice); Overpass mirror rotation, tile error notice, offline sample-area fallback and permission denial are covered.
- [x] axe scans report **0 serious/critical violations** on all scanned pages, dialogs, English copy and mobile menu.
- [x] Keyboard-only roll → detail dialog → focus trap → Escape restores focus.
- [x] Service worker registers at subpath scope, precaches >100 entries and offline reload/deep hash routes work after first visit.
- [x] Edge cases found during QA fixed: skip-link hash conflict, nested dialog Escape handling, language switch accessible-name mismatch, light-eyebrow and button contrast, footer tag mobile overflow, broken source URLs.

Evidence:

```text
$ npx playwright test
28 × [desktop-chrome] passed
 3 × [mobile-chrome] passed
31 passed (1.6m)
```

## 5. Screenshots and Lighthouse

- [x] 9 app screenshots generated from the production build: 6 desktop (1440×900) + 3 mobile (390×844 @2x).
- [x] 1280×640 social preview generated with self-hosted brand fonts, logo and a licensed photo, visually reviewed.
- [x] Lighthouse mobile run against the subpath build: Performance 96, Accessibility 100, Best Practices 100, SEO 100.
- [x] Lighthouse variance disclosed (3 runs: Performance 92–96; other categories 100 each).

Evidence:

```text
$ node scripts/screenshots.mjs
Capturing screenshots from http://127.0.0.1:.../danexlab-makanapamy/
App screenshots written to docs/screenshots/
Social preview written to docs/social-preview.png (1280×640)

$ node scripts/lighthouse.mjs --no-build
  Performance: 96
  Accessibility: 100
  Best Practices: 100
  SEO: 100
  First Contentful Paint: 1.1 s (score 100)
  Largest Contentful Paint: 1.1 s (score 100)
  Total Blocking Time: 230 ms (score 87)
  Cumulative Layout Shift: 0.039 (score 99)
  Speed Index: 1.6 s (score 100)
```

## 6. Dependency security

- [x] `npm audit --omit=dev`: 0 vulnerabilities.
- [x] `npm audit`: 4 moderate, 0 high, 0 critical — all dev-only (`vite-plugin-pwa` → `workbox-build` → `glob`/`minimatch`); documented in `docs/QA_REPORT.md`.
- [x] No high/critical unresolved findings in shipped or development dependencies.
- [x] Fix path not forced because `npm audit fix --force` would install a breaking downgrade (`workbox-build@7.3.0`); revisit with upstream updates.

Evidence:

```text
npm audit --omit=dev: meta={"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}
npm audit:             meta={"info":0,"low":0,"moderate":4,"high":0,"critical":0,"total":4}
```

## 7. Documentation and community files

- [x] `README.md` with screenshots, features, setup, architecture, QA evidence link, privacy, deployment, AI disclosure, credits and maintainer.
- [x] `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `ROADMAP.md`, `BRANDING.md`, `THIRD_PARTY_NOTICES.md`, `LICENSE` (MIT).
- [x] `docs/QA_REPORT.md`, `docs/AI_DISCLOSURE.md`, `docs/REPO_METADATA.md`, `docs/CREDITS.md`, `docs/LICENCE_INVENTORY.md`, `docs/RELEASE_CHECKLIST.md`.
- [x] `.github/ISSUE_TEMPLATE/{bug_report,feature_request,data_correction}.yml`, `config.yml`, `pull_request_template.md`, `labels.yml`.
- [x] `.github/workflows/ci.yml` and owner-gated `.github/workflows/pages.yml` (`workflow_dispatch` only).
- [x] `npm run audit:repo` passes on the final tree.

## 8. Git hygiene (local only)

- [x] Git initialised locally with default branch `main`; local user name/email configured only as generic repo-local values or omitted from docs.
- [x] Meaningful commits made; working tree clean after final docs update.
- [x] Local annotated tag `v0.1.0-rc.1` created.
- [x] No remote configured; `npm run audit:repo` confirms no remote / remote-tracking branches.
- [x] `docs_dev/` remains untracked/ignored.

## 9. Owner-gated publication and deployment — NOT DONE (requires approval)

- [ ] Owner approves creating the public GitHub repository under `danexlab`.
- [ ] Owner adds remote and pushes `main` + tags.
- [ ] Repository description, topics, social preview, labels and private vulnerability reporting applied (`docs/REPO_METADATA.md`).
- [ ] `ci.yml` passes on GitHub Actions (first real run — not executed here).
- [ ] Repository **Settings → Pages → Source: GitHub Actions** configured.
- [ ] Manual `pages.yml` `workflow_dispatch` run succeeds and **the deployed subpath is verified**: page loads, manifest/icons correct, service worker scope correct, offline reload works, `/danexlab-makanapamy/` 404 handling and credits display.
- [ ] Verified live URL added to README/package metadata/repository website field only after verification.
- [ ] Optional post-deploy smoke: installability on a real Android/iOS device, Lighthouse against production URL, DNS/custom domain decision.

> Nothing in section 9 has been performed. The release candidate is local-only and requires explicit owner approval before any public step.
