# Release Checklist — MakanApaMY v0.1.0-rc.1

Release candidate: **v0.1.0-rc.1**
Date: **2026-12-31**
Owner: Danish Asyraf (DanexLab)
Public repository: <https://github.com/V3XXXX/danexlab-makanapamy>
Live app: <https://v3xxxx.github.io/danexlab-makanapamy/>

This checklist is completed with **real command and CI outputs**. The release candidate was prepared local-only first; the owner then explicitly approved public repository creation, push and GitHub Pages deployment under the authenticated GitHub account `V3XXXX` (`danexlab` user/org does not exist on GitHub). Sections 1–8 record pre-release verification; section 9 records the approved publication and live verification.

## 1. Scope and guardrails

- [x] RM0 static PWA, no paid services, no accounts, no API keys, no runtime AI.
- [x] No remote repository, push, deployment or public release occurred before explicit owner approval; publication happened only after the owner approved `V3XXXX/danexlab-makanapamy` and Pages deployment.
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

The same `npm run verify` step passed in GitHub Actions CI on the published repository (run `52922484162`, and again in run `52923363469` after action upgrades).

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

## 8. Git hygiene

- [x] Git initialised with default branch `main`; repo-local commit identity set to `Danish Asyraf` / GitHub noreply-style address.
- [x] Meaningful commits made; working tree clean at each release checkpoint.
- [x] Annotated tag `v0.1.0-rc.1` created (moved to the final published release-candidate commit before the final push).
- [x] Before owner approval, `npm run audit:repo` passed with `249 tracked files, remotes: none`; the remote-free check is now opt-in (`RELEASE_LOCAL_ONLY=true npm run audit:repo`) so published clones/CI can run `npm run verify`.
- [x] `docs_dev/`, `dist/`, `test-results/`, `playwright-report/` remain untracked/ignored.

## 9. Owner-approved publication and deployment — DONE

- [x] Owner explicitly approved public repository creation, push and GitHub Pages deployment.
- [x] Owner selected `V3XXXX/danexlab-makanapamy` after confirming `danexlab` user/org does not exist and `gh` is authenticated as `V3XXXX`; all repository links (package, About page, footer, issue templates, tests, docs) updated before push.
- [x] Public repository created: <https://github.com/V3XXXX/danexlab-makanapamy>; `main` and tag `v0.1.0-rc.1` pushed; remote `origin` configured.
- [x] Repository description, homepage, 14 topics, 16 custom labels, Wiki-off and private vulnerability reporting applied via `gh`. **Remaining manual owner step:** upload `docs/social-preview.png` in **Settings → General → Social preview** (no REST API). Optional branch protection not configured.
- [x] `ci.yml` passed on GitHub Actions: run `52922484162` (1m51s) on the release push; run `52923363469` (2m4s) after upgrading actions to `checkout@v7`, `setup-node@v7`, `upload-artifact@v7` (cleared Node 20 deprecation warning).
- [x] Pages configured with **Source: GitHub Actions** (`build_type: workflow`).
- [x] Manual `pages.yml` `workflow_dispatch` passed: run `52922789356`, then run `52923661544` after upgrading `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5` (build 50s, deploy 7s).
- [x] **Deployed subpath verified live** at <https://v3xxxx.github.io/danexlab-makanapamy/> (Chrome 160 Playwright smoke, 2026-12-31):
  - HTTP `200` for HTML, `manifest.webmanifest`, `sw.js`, `favicon.svg`, `theme-init.js`; HTML has CSP meta and relative `./` asset paths.
  - Manifest: `MakanApaMY — DanexLab`, `start_url: ./`, `scope: ./`, `display: standalone`, 3 icons.
  - Service worker scope `https://v3xxxx.github.io/danexlab-makanapamy/`, script `.../sw.js`, active/activating.
  - Home, `#/katalog`, `#/peta`, `#/simpanan`, `#/pasport`, `#/tentang` render; About repo link points to the live repository.
  - After reload with SW control, offline navigation to `#/katalog` rendered the catalogue grid.
  - Console errors `0`, page errors `0`, HTTP responses ≥400 `0`; third-party hosts contacted only `api.open-meteo.com` and `tile.openstreetmap.org`.
- [x] Verified live URL added to README, `package.json` metadata, repository homepage and docs only after the live smoke passed.
- [ ] Optional post-deploy follow-ups (not done): install prompts on real Android/iOS hardware, Lighthouse against the public URL, repository social-preview upload, custom domain decision.

> Publication and deployment were performed only after explicit owner approval. The Pages workflow remains manual-dispatch only; pushes never auto-deploy.
