# QA Report — MakanApaMY v0.1.0 release candidate

Snapshot date: **2026-12-31**. Sections 1–7 record local verification of release candidate `v0.1.0-rc.1`; section 8 records the owner-approved publication to <https://github.com/V3XXXX/danexlab-makanapamy> and live GitHub Pages verification at <https://v3xxxx.github.io/danexlab-makanapamy/>.
All figures below are copied from actual command runs and GitHub Actions runs. Nothing is estimated or projected. Commands can be re-run from the repository root.

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (`Microsoft Windows NT 10.0.26300.0`), PowerShell 5.1 |
| Node.js / npm | v26.15.1 / 12.0.2 (project requires Node ≥ 22.12) |
| Git | 2.56.1.windows.2 (repository local only at time of QA; no remote) |
| Browser for E2E / Lighthouse / screenshots | System Google Chrome 160.0.8195.45 |
| Core tool versions | Vite 8.4.6, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.2, Playwright 1.66.1, Lighthouse 13.9.1, axe-core 4.14.1 |

## 1. Static checks, tests and build

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **Passed** — `tsc -b --pretty false`, 0 errors |
| ESLint | `npm run lint` | **Passed** — `eslint . --max-warnings 0`, 0 errors / 0 warnings |
| Unit + integration tests | `npm run test` (`vitest run`) | **Passed** — **9 test files, 122 tests** (duration ≈ 8.0 s) |
| Production build | `npm run build` | **Passed** — Vite 8.4.6, built in ≈ 1.4 s; PWA injectManifest built `dist/sw.js` |

### Test suite composition (9 files, 122 tests)

| Area | File |
| --- | --- |
| Core utilities: storage keys/fallbacks, formatting, i18n parity, catalogue accessors, share helpers, PWA guards | `tests/unit/core.test.ts` |
| Deterministic recommendation engine, modes, filters, relaxation explanations, roulette | `tests/unit/recommend.test.ts` |
| Open-Meteo client, WMO mapping, timeout/cache/fallback | `tests/unit/weather.test.ts` |
| Overpass client: endpoint rotation, throttle, cache, parsing, fallback | `tests/unit/places.test.ts` |
| Home page flows: roulette, modes, filters, weather fallback | `tests/integration/home.test.tsx` |
| Catalogue page: search, filters, sort, pagination, URL state, detail modal | `tests/integration/catalogue.test.tsx` |
| Favourites, passport, about, 404 and local persistence | `tests/integration/pages.test.tsx` |
| App shell: routing, language/theme, favourites/passport provider | `tests/integration/app.test.tsx` |
| Map page: permission-gated geolocation, Overpass failure/offline fallback | `tests/integration/map.test.tsx` |

### Build output (production)

| Artifact | Raw | Gzip |
| --- | --- | --- |
| `dist/index.html` | 2.72 kB | 1.11 kB |
| `dist/assets/index-*.css` | 56.48 kB | 10.93 kB |
| `dist/assets/leaflet-*.css` | 15.12 kB | 6.36 kB |
| `dist/assets/index-*.js` (main app) | 330.77 kB | 74.02 kB |
| `dist/assets/react-vendor-*.js` | 248.15 kB | 78.93 kB |
| `dist/assets/motion-*.js` | 174.13 kB | 60.63 kB |
| `dist/assets/leaflet-*.js` (map route, lazy) | 148.18 kB | 43.02 kB |
| `dist/sw.js` | 24.37 kB | 7.94 kB |
| Precache manifest | **123 entries / 6986.73 KiB** | — |

Fonts are self-hosted WOFF2 assets (Space Grotesk, Plus Jakarta Sans, IBM Plex Mono). No external font or CDN requests occur at runtime.

## 2. Data, images, licences and sources

| Audit | Command | Result |
| --- | --- | --- |
| Dataset | `npm run audit:data` | **Passed** — 166 dishes: 83 Wikimedia Commons photos, 83 original fallback illustrations; 16/16 states & federal territories associated (15/16 with a state-primary dish; Putrajaya represented via a dish association); categories: nasi 24, mi 28, lauk 39, roti 11, sup 5, snek 18, kuih 19, pencuci mulut 12, minuman 10 |
| Photo licences in dataset | `npm run audit:data` | CC BY-SA 4.0 ×47, CC BY 2.0 ×10, CC BY-SA 2.0 ×8, CC BY-SA 3.0 ×7, CC0 ×5, CC BY 3.0 ×2, Public domain ×2, CC BY 4.0 ×1, CC BY-SA 2.5 ×1 — all accepted free licences |
| Images & credits | `npm run audit:images` | **Passed** — 83 WebP files at 960×720, total 5.67 MB, average 70 KB, largest `yong-tau-foo.webp` 178 KB; 83 fallbacks; 0 orphan images; `docs/CREDITS.md` lists all 83 photo credits |
| Licence inventory | `npm run audit:licences` | **Passed** — 633 npm packages inventoried (85 uninstalled platform optional packages skipped); no missing or disallowed licences; 3 font licence texts present; `docs/LICENCE_INVENTORY.md` regenerated |
| Source schema (offline) | `npm run fetch:sources -- --offline` | **Passed** — 166 dishes, 249 references, 236 unique URLs; HTTPS only; allowed Wikipedia/Wikimedia Commons hosts; labels present; no duplicate URL within a dish |
| Source reachability (live) | `node scripts/verify-sources.mjs` | **Passed** — **236/236 unique source URLs responded with HTTP 2xx/3xx** (HEAD with redirects, 8-way pool, timeout and retries) |

Honesty checks enforced by `scripts/audit-data.mjs`: every dish has unique ID, Malay + English name and description, state association, category, ordered estimated MYR range, meals, weather tags, dietary tags, image path, credit/licence, and ≥1 reference; no halal-certification or nutrition claims are recorded. During QA, 22 initially broken English Wikipedia links were replaced with relevant existing English or Bahasa Melayu Wikipedia articles/pages, and the live check was re-run to 236/236 passing.

## 3. End-to-end tests (Playwright)

Command: `npx playwright test` against the **production build served at a repository subpath** (`http://127.0.0.1:4192/danexlab-makanapamy/`), desktop Chrome 1440×900 and mobile Chrome emulation 390×844 (DPR 2, touch), reduced-motion emulation, `ms-MY` locale, `Asia/Kuala_Lumpur` timezone.

**Result: 31 passed, 0 failed (28 desktop + 3 mobile), 1.6 min.**

| Spec | Desktop | Mobile | Coverage highlights |
| --- | --- | --- | --- |
| `tests/e2e/home.spec.ts` | 5 | — | Deterministic roll from seeded RNG; only Open-Meteo contacted as third party; displayed dish matches engine output; every mode enforces its hard rule; impossible filters explained and relaxed one at a time; Open-Meteo failure falls back to manual weather and Mode Cuaca obeys it |
| `tests/e2e/catalogue.spec.ts` | 3 | — | 24-item pagination + load more; honest photo/illustration counts; search + category + state + diet + sort composition; shareable URL filters; attributed detail modal with favourite toggle |
| `tests/e2e/pages.spec.ts` | 7 | — | Favourites add/remove/confirm-clear/persist/empty state; passport stamps, tried filter, persistence and clear confirmation; completed state stamp + nationwide section; About privacy/honesty/AI/credits checks; bilingual 404; language and theme toggle persistence |
| `tests/e2e/shell.spec.ts` | 3 | — | Desktop navigation and `aria-current` across all routes with no third-party calls; skip link focuses main content without breaking hash routing; offline/online notice |
| `tests/e2e/map.spec.ts` | 7 | — | Permission-gated geolocation; rounded `(around:2000,3.14,101.69)` Overpass query without raw coordinates; Overpass mirror rotation; denial message; tile-error notice with usable list; offline example-area fallback; nearby list/markers |
| `tests/e2e/a11y.spec.ts` | 3 | — | axe scans (see §4); keyboard-only roll → detail dialog → focus trap → Escape closes nested-safe and restores focus |
| `tests/e2e/offline-pwa.spec.ts` | 1 | — | Real service worker registered with scope `/danexlab-makanapamy/`, script `.../sw.js`, precache >100 entries; manifest link; seeded weather cache; offline reload and deep hash routes (`#/katalog`, `#/simpanan`, `#/pasport`) render after first visit |
| `tests/e2e/mobile.spec.ts` | — | 3 | Mobile menu opens/navigates/closes on Escape and restores focus; every route fits 390px without horizontal overflow; touch roll + save to favourites; mobile axe scan of home and open menu |

All network calls in E2E are stubbed with CORS-correct fixtures except where offline or failure behaviour is explicitly tested; tests fail on unexpected console errors/page errors, and assert no horizontal overflow at 390×844 and 1440×900.

## 4. Accessibility

- **axe-core via `@axe-core/playwright`**: automated WCAG 2.1/2.2 A/AA + best-practice rules run against:
  - Desktop: home (Bahasa Melayu), catalogue, favourites with items, passport with stamps, about, 404, map, home in English, open dish detail modal, open share modal.
  - Mobile: home and open navigation menu.
  - **Result: 0 serious or critical violations** across all scans.
- Fixes made because of axe findings during QA:
  - `.eyebrow-light` on dark ink surfaces now uses paper colour (previous inherited `#9b2c17` on `#141613`, contrast 2.39:1).
  - `.btn-lime` / `.btn-ink` / `.btn-hot` selectors were hardened so colour variants win over inherited text utility classes on dark sections (previous paper-on-lime contrast 1.06:1).
  - Language switch accessible name now includes its visible text (`Switch to English EN` / `Tukar ke Bahasa Melayu BM`), fixing `label-content-name-mismatch`.
- **Keyboard**: Playwright keyboard-only test rolls, opens a dish detail dialog, verifies focus stays trapped inside the dialog and is restored to the trigger after `Escape`. Modal stack ensures nested Share dialog does not close the parent detail dialog on `Escape`.
- **Reduced motion**: unit test setup forces reduced-motion mode; roulette settles via the reduced-motion path; E2E uses `reducedMotion: 'reduce'`.
- **Colour contrast**: functional text uses AA colour tokens in light and dark themes; axe colour-contrast rule passes on scanned pages.

## 5. Lighthouse (mobile, production build, subpath)

Command: `node scripts/lighthouse.mjs --no-build` (Lighthouse 13.9.1, headless Chrome 160.0.8195.45, mobile 390×844 form factor, simulated throttling, against `http://127.0.0.1:4193/danexlab-makanapamy/`). Report saved locally at `docs_dev/lighthouse/lighthouse-mobile.json` and `summary.json` (gitignored).

| Category | Latest run | Range across 3 local runs on 2026-12-31 |
| --- | --- | --- |
| Performance | **96** | 92–96 (96, 92, 96) |
| Accessibility | **100** | 100 |
| Best Practices | **100** | 100 |
| SEO | **100** | 100 |

Latest run metrics: First Contentful Paint **1.1 s**, Largest Contentful Paint **1.1 s**, Total Blocking Time **230 ms** (score 87), Cumulative Layout Shift **0.039**, Speed Index **1.6 s**. Weighted audits below 100 in the latest run: only Total Blocking Time and Cumulative Layout Shift.

Notes: the audit runs against a local static server with loopback latency, so absolute timings are not a field-data claim. Run-to-run variation (92–96 performance, TBT 230–340 ms, CLS 0–0.039) is normal for simulated mobile Lighthouse on a local machine. All four categories are ≥90 in every run recorded.

## 6. Dependency security

| Command | Result |
| --- | --- |
| `npm audit --omit=dev` | **0 vulnerabilities** (info 0, low 0, moderate 0, high 0, critical 0) in shipped runtime dependencies |
| `npm audit` | **4 moderate, 0 high, 0 critical** |

The 4 moderate findings are all in the **development-only build toolchain**:

- `glob` (9.0.0–15.0.13): 3 moderate advisories (AbortSignal cancellation bypass allowing post-timeout filesystem traversal, `includeChildMatches` ignore-pattern leak, `childrenIgnored()` bypass for literal path prefixes) and a dependency on vulnerable `minimatch`.
- `minimatch` (7.0.0–11.0.7): 2 moderate advisories (denial of service via globparts amplification; `escape()` output mismatch).
- Path: `vite-plugin-pwa` → `workbox-build` → `glob` → `minimatch`. These packages run at build time on trusted project inputs and are **not bundled into `dist/`** or shipped to users.
- `npm audit` reports a fix only via `npm audit fix --force`, which would downgrade/change `workbox-build` to 7.3.0 as a breaking change. It was not forced during the release candidate; the finding is documented and should be revisited when `vite-plugin-pwa`/`workbox-build` publish a compatible update. No high or critical advisories exist in the full tree.

## 7. Screenshots and visual checks

Command: `node scripts/screenshots.mjs` (production build, subpath server, system Chrome). API fixtures stub Open-Meteo (rain, 27 °C) and three sample Overpass places so captures are deterministic; map tiles are real OpenStreetMap tiles fetched at capture time.

| File | Viewport |
| --- | --- |
| `docs/screenshots/home-desktop.png` | 1440×900 |
| `docs/screenshots/home-result-desktop.png` | 1440×900 |
| `docs/screenshots/catalogue-desktop.png` | 1440×900 |
| `docs/screenshots/map-desktop.png` | 1440×900 |
| `docs/screenshots/passport-desktop.png` | 1440×900 |
| `docs/screenshots/about-desktop.png` | 1440×900 |
| `docs/screenshots/home-mobile.png` | 390×844 @2x |
| `docs/screenshots/home-result-mobile.png` | 390×844 @2x |
| `docs/screenshots/catalogue-mobile.png` | 390×844 @2x |
| `docs/social-preview.png` | 1280×640 |

Visual review confirmed: consistent DanexLab palette and editorial layout, legible contrast after fixes, no overlapping social-preview badges, no clipped content in captured viewports, and no horizontal overflow in desktop/mobile E2E checks.

## 8. Release-gate audits and owner-approved publication

| Check | Result |
| --- | --- |
| `npm run audit:repo` (pre-push local check) | **Passed** — 143 text files scanned, 0 secret/email/machine-path findings; required release files 25/25 present; `.opencode/` 10 files clean; `docs/CREDITS.md` covers all 83 photos; social preview 1280×640; git: 249 tracked files, no remotes at that time |
| Remote-free guard | Moved from always-on to opt-in (`RELEASE_LOCAL_ONLY=true npm run audit:repo`) before publication so the published repository and CI checkouts can run `npm run verify`; the local pre-push run above had no remote. |
| `npm run verify` | **Passed** locally and **passed in GitHub Actions** (`ci.yml`) |
| Public repository | <https://github.com/V3XXXX/danexlab-makanapamy> — created public after explicit owner approval on 2026-12-31 (owner chose authenticated account `V3XXXX` because `danexlab` user/org does not exist). `main` + tag `v0.1.0-rc.1` pushed; description, topics, labels and private vulnerability reporting applied; Wiki disabled. |
| CI runs | **Passed** run `52922484162` (1m51s) on the release push; **passed** run `52923363469` (2m4s) after upgrading actions to `checkout@v7`, `setup-node@v7`, `upload-artifact@v7` |
| Pages deployment | Pages configured with `build_type: workflow`; owner-gated manual `pages.yml` runs **passed**: `52922789356`, then `52923661544` after action upgrades (`configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`; build 50s, deploy 7s) |

### Live verification of <https://v3xxxx.github.io/danexlab-makanapamy/>

| Check | Measured result |
| --- | --- |
| HTTP assets | `200` for `/danexlab-makanapamy/` (HTML 2719 bytes), `manifest.webmanifest` (662 bytes, `application/manifest+json`), `sw.js` (33522 bytes), `favicon.svg`, `theme-init.js` |
| HTML | CSP meta present; manifest link `./manifest.webmanifest`; relative asset paths (`./favicon.svg`, `./theme-init.js`, `./assets/...`) |
| Manifest | `name: MakanApaMY — DanexLab`, `start_url: ./`, `scope: ./`, `display: standalone`, 3 icons |
| Service worker | Active/activating registration with scope `https://v3xxxx.github.io/danexlab-makanapamy/` and script `https://v3xxxx.github.io/danexlab-makanapamy/sw.js` |
| Live routes (Playwright, Chrome 160, 1440×900) | Home H1 “Makan apa hari ini? Jom kita putuskan.”; `#/katalog`, `#/peta`, `#/simpanan`, `#/pasport`, `#/tentang` all rendered expected headings; About repository link points to `https://github.com/V3XXXX/danexlab-makanapamy` |
| Offline after first visit | Reloaded online to become SW-controlled, switched context offline, navigated to `#/katalog` → catalogue grid visible |
| Runtime errors | Console errors: **0**; page errors: **0**; HTTP responses ≥400: **0** |
| Third-party hosts contacted during live smoke | Only `api.open-meteo.com` and `tile.openstreetmap.org` (Overpass was not triggered without a geo/search action) |

## 9. Known limitations and remaining manual steps

These are stated plainly rather than hidden:

1. **Browser coverage.** E2E, Lighthouse, screenshots and the live smoke ran on system Chrome only. Firefox and Safari/iOS are not automatically tested; mobile checks use Chrome device emulation (390×844, touch, DPR 2), not a physical device.
2. **Live API integration is stubbed in automated tests.** Open-Meteo and Overpass responses are deterministic fixtures in E2E tests and screenshots. The live smoke reached `api.open-meteo.com` and `tile.openstreetmap.org` successfully, but live Overpass availability/latency and CORS behaviour are outside our control and may change.
3. **Lighthouse variance.** Three local runs produced Performance 92–96; Accessibility, Best Practices and SEO were 100 each time. Loopback timings differ from real mobile field data; a post-deploy Lighthouse run against the public URL was not performed as part of this report.
4. **Dev-only npm advisories.** Four moderate advisories remain in the build toolchain (`glob`/`minimatch` through `vite-plugin-pwa` → `workbox-build`); an upstream-compatible update was not yet available without a breaking downgrade. Zero vulnerabilities in runtime dependencies.
5. **Data is a curated guide, not an authoritative register.** Price estimates and dietary tags are guidance only; dish descriptions are simplified and bilingual copy may need native-speaker polish. Corrections are welcome via the data-correction issue template.
6. **Photo coverage.** 83 of 166 dishes have accepted Wikimedia Commons photos; the remaining 83 deliberately use the original fallback illustration rather than a non-compliant image.
7. **PWA install/update UX** was verified in desktop Chrome and via service-worker/offline tests (local and live); actual install prompts on Android/iOS were not tested on physical devices.
8. **Repository settings that need the GitHub web UI or owner decision:** uploading `docs/social-preview.png` as the repository social preview (no REST API exists for this), optional branch protection/required checks for `CI`, and optional Discussions/custom domain. Labels, topics, description, homepage, Wiki-off and private vulnerability reporting were applied via API. The Pages workflow remains `workflow_dispatch` only by design.

## 10. Reproduce this report

```bash
npm ci
npm run verify
npm run fetch:sources -- --offline
node scripts/verify-sources.mjs
npx playwright test
node scripts/lighthouse.mjs --no-build
npm audit --omit=dev
npm audit
```

Raw Lighthouse JSON and logs from this run are kept in the gitignored `docs_dev/` folder for local inspection.
