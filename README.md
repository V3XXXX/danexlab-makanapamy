# MakanApaMY

**Solving Malaysia's most unnecessary national crisis.**

MakanApaMY is a free, static, bilingual (Bahasa Melayu + English) Malaysian food discovery and decision app by **DanexLab** (Experiment 001). One tap rolls a rule-based recommendation from a local catalogue of **166 Malaysian dishes**, filtered by budget, meal, state, craving, dietary needs and live or manual weather. No account, no API key, no server, no AI API at runtime, RM0.

Created and maintained by **Danish Asyraf** (DanexLab).

> **Live app:** <https://v3xxxx.github.io/danexlab-makanapamy/> · **Repository:** <https://github.com/V3XXXX/danexlab-makanapamy> · **Release candidate:** `v0.1.0-rc.1` (owner-approved public repository and GitHub Pages deployment, verified live on 2026-12-31).

![MakanApaMY home page on desktop](docs/screenshots/home-desktop.png)

| Desktop recommendation | Mobile home | Catalogue (mobile) | Nearby map |
| --- | --- | --- | --- |
| ![Recommendation result](docs/screenshots/home-result-desktop.png) | ![Mobile home](docs/screenshots/home-mobile.png) | ![Catalogue on mobile](docs/screenshots/catalogue-mobile.png) | ![Nearby map](docs/screenshots/map-desktop.png) |

More screens: [catalogue (desktop)](docs/screenshots/catalogue-desktop.png), [Food Passport](docs/screenshots/passport-desktop.png), [about](docs/screenshots/about-desktop.png), [mobile result](docs/screenshots/home-result-mobile.png). The social preview card is at [`docs/social-preview.png`](docs/social-preview.png) (1280×640).

## What it does

- **One-click decision engine** — deterministic, testable rules score dishes by budget fit, meal, state, mood, weather and dietary guidance. The roulette animation is skippable and respects reduced-motion settings.
- **Six modes** — Pokai, Student, Baru Gaji, Hujan, Diet Esok and Cuaca (weather-smart). When filters are impossible, the app says which constraints emptied the pool and offers one-tap relaxations instead of silently dropping them.
- **Filters that compose** — max budget (estimated MYR), meal time, state/territory, mood, category, dietary guidance (vegetarian-friendly, vegan-friendly, no pork/beef/seafood, etc.) and weather.
- **Weather-aware recommendations** — optional Open-Meteo lookup using rounded coordinates or a preset city, with caching, a timeout and a manual weather fallback.
- **166-dish catalogue** — searchable, sortable, paginated, every dish with Malay + English names and descriptions, estimated price range, meal/weather/mood tags, sources, and either a licensed Wikimedia Commons photo or the original fallback illustration.
- **Nearby food map** — Leaflet + OpenStreetMap with Overpass nearby eateries. Geolocation is requested only after a button press; coordinates are rounded to two decimal places before any request. Endpoint rotation, caching, offline/empty/error states and a curated area fallback are built in.
- **Favourites and Food Passport** — saved locally in LocalStorage; passport stamps per state/territory with a reset confirmation.
- **Shareable cards** — client-side Canvas card with PNG download, copy text and Web Share when available.
- **Bilingual and themed** — Bahasa Melayu Malaysia default, instant English switch, light/dark/system theme, both persisted locally.
- **Installable PWA** — installable manifest, custom service worker, precached app shell, food images, fonts and icons. Deep hash routes work offline after the first visit.
- **Accessible** — skip link, semantic landmarks, keyboard-operable dialogs with focus trap/restore, visible focus, reduced-motion support and AA-colour decisions audited with axe.

## Honest data

- Prices are **estimates in MYR**, shown as ranges with an “anggaran / estimate” label. They are not verified menu prices.
- Dietary tags describe typical ingredients or preparation. They are **not** halal, halal-certification, allergy or medical advice.
- No record invents halal certification, nutrition facts, restaurant ratings or verified origins.
- Every dish lists at least one Wikipedia or Wikimedia Commons reference. The source check script validates the schema offline and checks live reachability of every unique URL.
- Food photos come **only** from Wikimedia Commons under an accepted free licence (CC0, public domain, CC BY, CC BY-SA). Author, licence and source URL are stored for every photo and listed in [`docs/CREDITS.md`](docs/CREDITS.md) and in the app. Dishes without an accepted photo use the neutral original fallback illustration (`public/food/fallback.svg`).

Current dataset: 166 dishes, 83 Wikimedia Commons photos, 83 fallback illustrations, all 16 states/federal territories represented, 9 categories.

## Privacy

- No analytics, no cookies, no fingerprinting, no third-party scripts, no external fonts or CDNs.
- Preferences, favourites, passport stamps and API caches live in LocalStorage under the `danex.makanapamy.v1.*` prefix.
- Geolocation is requested only after a clear user action, and only rounded coordinates (2 decimal places) are sent to Open-Meteo or Overpass.
- Runtime requests go only to Open-Meteo (weather), Overpass mirrors (nearby places) and OpenStreetMap tile servers (map), constrained by a Content Security Policy injected into the production build.
- Share cards are rendered locally in the browser; Web Share is used only on an explicit click.

## Tech stack

React 19 · TypeScript strict · Vite 8 · Tailwind CSS 4 · Lucide React · Motion · React Router (HashRouter for static subpath hosting) · Leaflet + OpenStreetMap · vite-plugin-pwa (custom `injectManifest` service worker) · Vitest + Testing Library · Playwright · ESLint · Sharp.

Fonts are self-hosted under the SIL Open Font License 1.1: Space Grotesk, Plus Jakarta Sans and IBM Plex Mono (licence texts in `public/fonts/licenses/`).

## Run locally

Requirements: Node.js ≥ 22.12 and npm. For end-to-end tests and screenshots, Google Chrome is used automatically if installed (override with `PLAYWRIGHT_CHROME_PATH`).

```bash
npm ci
npm run dev               # local dev server
npm run build             # production build to dist/
npm run preview:subpath   # serve dist/ at /danexlab-makanapamy/ like GitHub Pages
```

Other scripts:

```bash
npm run typecheck         # tsc --noEmit-style project build check
npm run lint              # ESLint, zero warnings allowed
npm run test              # Vitest unit + integration tests
npm run test:e2e          # Playwright E2E against the production build at a subpath
npm run verify            # typecheck + lint + test + build + data/image/licence/repo audits
npm run audit:data        # dataset schema, counts, states, attribution, sources
npm run audit:images      # image files, WebP dimensions, credits
npm run audit:licences    # font and dependency licence inventory
npm run audit:repo        # pre-release secrets, private data, required files, git hygiene
npm run fetch:sources     # validate sources offline, or live HTTP reachability without --offline
npm run screenshots       # regenerate docs/screenshots/ and docs/social-preview.png
npm run lighthouse        # mobile Lighthouse against the built subpath
```

`npm run screenshots` and `npm run lighthouse` regenerate local reports under the gitignored `docs_dev/` folder and screenshots under `docs/screenshots/`.

## Testing and quality evidence

All results are measured locally and recorded in [`docs/QA_REPORT.md`](docs/QA_REPORT.md). Summary from the release-candidate verification run:

- TypeScript project check and ESLint pass with zero warnings.
- **122 Vitest unit + integration tests passed** across 9 files (engine/modes, storage, formatting/i18n, weather, places, catalogue, map, page and app flows).
- **Playwright E2E passed** against the production build served at `/danexlab-makanapamy/`: 28 desktop tests and 3 mobile (390×844) tests, covering rolling, every mode, filter relaxation, manual weather fallback, catalogue URL filters, map permission/offline/error states, favourites, passport, about, 404, language/theme persistence, keyboard operation, axe accessibility scans, service worker registration, precache and offline deep hash routes.
- **Lighthouse mobile** (simulated throttling, production subpath): Performance 96, Accessibility 100, Best Practices 100, SEO 100.
- Dataset audits pass: 166 dishes, 83 photos, 83 fallbacks, 249 references across 236 unique URLs; live reachability verified for all 236 URLs at the time of the run.
- `npm audit --omit=dev` reports 0 vulnerabilities. Full `npm audit` reports 4 moderate dev-only findings in `glob`/`minimatch` via the `vite-plugin-pwa` → `workbox-build` build toolchain; 0 high/critical. Details and rationale are in the QA report.
- Visual captures: 9 app screenshots (desktop 1440×900 and mobile 390×844) plus 1280×640 social preview. No horizontal overflow at 390px or 1440px in E2E checks.
- **GitHub Actions CI** passed on the public repository (typecheck, lint, 122 unit/integration tests, build, audits, Playwright E2E). The owner-approved manual Pages workflow deployed successfully; live verification confirmed HTTP 200 assets, correct manifest and service-worker scope, offline deep-route reload, zero console/page errors and no failed responses.

See [`docs/QA_REPORT.md`](docs/QA_REPORT.md) for commands, environment, measured outputs, live deployment evidence and known limitations.

## Deploying to GitHub Pages

The build uses relative asset paths (`base: './'`) and hash routing, so the same `dist/` works at a domain root or at `https://<user>.github.io/danexlab-makanapamy/`. MakanApaMY is published at <https://v3xxxx.github.io/danexlab-makanapamy/>.

The deployment is owner-gated and never deploys on push:

1. Push or merge the release commit to `main` (CI runs automatically).
2. In GitHub, open **Actions → Deploy to GitHub Pages → Run workflow** (`workflow_dispatch`).
3. The workflow runs `npm run verify`, builds `dist/` and deploys it with the official GitHub Pages actions (`configure-pages`, `upload-pages-artifact`, `deploy-pages`).
4. After deployment, verify the subpath, manifest, service-worker scope, offline deep-route reload and credits, as recorded in [`docs/QA_REPORT.md`](docs/QA_REPORT.md).

To run the same production build locally at a GitHub Pages-style subpath: `npm run build && npm run preview:subpath`.

## Project structure

```text
src/
  components/   Layout, roulette, recommendation card, filters, modals, share card, weather, map UI
  data/         foods.json (canonical catalogue), typed accessors, modes/states/meta
  lib/          deterministic recommendation engine, i18n, weather, places, storage, format, PWA helpers
  pages/        Home, Catalogue, Map, Favourites, Passport, About, NotFound
  sw.ts         custom Workbox service worker (precache + runtime caches)
public/         food WebP photos + fallback SVG, self-hosted fonts + licences, icons, brand marks
scripts/        catalogue build, image fetch/optimise, audits, subpath server, screenshots, Lighthouse
tests/          unit, integration and Playwright E2E specs
docs/           requirements, architecture, design system, research, credits, QA report, release checklist
.github/        CI, owner-gated Pages deploy, issue/PR templates, labels
```

Planning checkpoints in `docs_dev/` are local-only and excluded from version control.

## AI-assisted development disclosure

MakanApaMY was built with substantial **AI-assisted development** using an OpenCode coding agent with project-local DanexLab specialist roles, under the direction and final review of the human owner, Danish Asyraf. AI assisted with code, tests, documentation, translation drafts, image verification scripts and catalogue curation. Every food fact, price estimate, source link and image licence was checked by validation scripts and audited against Wikimedia Commons metadata, and live link checks verify all reference URLs. AI can make mistakes: please report inaccuracies via the issue templates. See [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md). No AI API is called at runtime.

## Licence, credits and branding

- Code: MIT License — see [`LICENSE`](LICENSE).
- Food photos: Wikimedia Commons, CC0 / public domain / CC BY / CC BY-SA — full attribution in [`docs/CREDITS.md`](docs/CREDITS.md).
- Third-party services, fonts and open-source packages: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`docs/LICENCE_INVENTORY.md`](docs/LICENCE_INVENTORY.md).
- The DanexLab and MakanApaMY names, logos, poster artwork and taglines are brand identity and are not licensed for confusing reuse — see [`BRANDING.md`](BRANDING.md).
- Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL). Photos from [Wikimedia Commons](https://commons.wikimedia.org/).

## Contributing

Corrections to dish facts, sources, prices, translations, accessibility and code are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) and [`SECURITY.md`](SECURITY.md) first. Released under the MIT License; brand assets remain subject to [`BRANDING.md`](BRANDING.md).

## Maintainer

**Danish Asyraf** — creator and maintainer, [DanexLab on GitHub](https://github.com/V3XXXX). MakanApaMY is DanexLab Experiment 001.
