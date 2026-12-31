# Acceptance Criteria — MakanApaMY

Each item must be evidenced by a real command output, test name, or screenshot before release sign-off.

## A. Content & data
- [x] AC-01 Catalogue JSON contains ≥100 unique dishes, each with unique ID, Malay + English name and description, state association, category, estimated price range (MYR), meals, weather suitability, dietary tags, image path, image attribution/licence, and ≥1 source.
- [x] AC-02 Dataset represents Malay, Chinese, Indian, Peranakan, Sabah and Sarawak food; covers ≥10 states/territories.
- [x] AC-03 Every record's `priceMin <= priceMax`; all prices marked “anggaran/estimate” in UI and docs.
- [x] AC-04 No record claims halal certification or nutrition facts; dietary tags documented as ingredient guidance, not certification.
- [x] AC-05 Every non-fallback image is WebP stored under `public/food/`, has accepted free licence, author, source URL, and appears in the credits page/data. Missing image → fallback illustration.
- [x] AC-06 `npm run audit:data` and `npm run audit:images` exit 0.

## B. Brand & UX
- [x] AC-07 Palette uses Ink #141613, Lime #D4FA45, Paper #F5F2E9, Chilli #FF6347, White #FFFFFF; no purple gradients or generic dashboard look.
- [x] AC-08 Space Grotesk, Plus Jakarta Sans, IBM Plex Mono are self-hosted WOFF2 with licence files/notices; no Google Fonts/CDN request at runtime.
- [x] AC-09 Original wordmark, favicon, 192/512/maskable/apple icons and fallback illustration exist and are used.
- [x] AC-10 Landing page, random recommendation, filters, roulette, six modes, weather, catalogue, map, favourites, passport, share card, language switch, theme switch and PWA install exist.
- [x] AC-11 UI defaults to Bahasa Melayu Malaysia; every visible UI string switches to English, including dish descriptions.
- [x] AC-12 Humour is playful and non-offensive; no racial/religious stereotypes.

## C. Behaviour
- [x] AC-13 One click/tap on hero CTA selects a recommendation deterministically from a seed and animates a roulette; reduced-motion users get an instant or minimal result.
- [x] AC-14 Budget/meal/state/mood/dietary filters compose; an empty result is explained and relaxable; no constraint is silently dropped.
- [x] AC-15 Modes apply their documented rules; Mode Hujan boosts warm/soup dishes; Diet Esok boosts lighter options with a non-medical disclaimer.
- [x] AC-16 Weather fetch uses rounded coordinates only, times out by 6s, caches, and falls back to manual weather input when unavailable.
- [x] AC-17 Map requires explicit geolocation click; denial shows explanation + manual city preset list; Overpass failure/rate-limit/offline yields cached or curated fallback with honest banner.
- [x] AC-18 Favourites and passport persist across reload in LocalStorage and can be cleared.
- [x] AC-19 Share card renders dish, mode, price estimate, brand and URL; PNG download and copy text work offline.
- [x] AC-20 Light/dark themes persist; system preference used first; functional contrast passes AA.

## D. Quality
- [x] AC-21 `npm run typecheck` passes (TS strict).
- [x] AC-22 `npm run lint` passes with zero errors.
- [x] AC-23 `npm run test` passes unit + integration; coverage of engine/modes/storage/weather/places logic.
- [x] AC-24 `npm run test:e2e` passes against the production build served at a repository subpath, covering primary flows and API failure/offline.
- [x] AC-25 Mobile 390×844 and desktop 1440×900 screenshots show no horizontal overflow; navigation usable on mobile.
- [x] AC-26 Automated accessibility scan (axe) has no serious/critical violations; keyboard walkthrough passes.
- [x] AC-27 Production build succeeds and all assets resolve under `/danexlab-makanapamy/`.
- [x] AC-28 Service worker registers; offline reload after first visit renders app shell, catalogue, favourites and passport.
- [x] AC-29 Lighthouse (mobile, production subpath) results recorded honestly; any score <90 has a documented reason.
- [x] AC-30 `npm audit --omit=dev` and full `npm audit` reviewed and documented; no unresolved critical/high in shipped dependencies.

## E. Release
- [x] AC-31 README has screenshots, features, architecture, setup, API credits, image credits, privacy, deployment.
- [x] AC-32 MIT LICENSE for original code; third-party licences respected and listed.
- [x] AC-33 CI workflow runs checks; deploy workflow is owner-gated (`workflow_dispatch`). No public repo/push/deploy occurred before explicit owner approval; after approval, `V3XXXX/danexlab-makanapamy` was published and GitHub Pages deployed and verified live.
- [x] AC-34 Release checklist, known limitations, actual test results and deployment instructions present.
- [x] AC-35 Git history has meaningful commits and a local RC tag; working tree clean.

## Verification snapshot (2026-12-31)

All items above are evidenced in [docs/QA_REPORT.md](QA_REPORT.md), [docs/RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) and the generated artifacts in `docs/screenshots/` and `docs/CREDITS.md`. Key measured results: 166 dishes (83 Commons photos + 83 fallback illustrations), 16/16 states/FTs associated, 122 Vitest tests passed, 31 Playwright E2E tests passed (28 desktop + 3 mobile), axe serious/critical violations 0, Lighthouse mobile Performance 96 / Accessibility 100 / Best Practices 100 / SEO 100, live source check 236/236 URLs reachable, runtime `npm audit --omit=dev` 0 vulnerabilities, full `npm audit` 4 moderate dev-only findings documented. GitHub Actions CI passed, and GitHub Pages deployed and verified live at <https://v3xxxx.github.io/danexlab-makanapamy/> after explicit owner approval.
