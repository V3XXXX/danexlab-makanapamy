# MakanApaMY

**Solving Malaysia's most unnecessary national crisis.**

MakanApaMY is a free, static, bilingual (Bahasa Melayu + English) Malaysian food decision assistant by **DanexLab** (Experiment 001). Tell it where you are, pick a dietary preference, and one tap answers the daily question: **“Nak makan apa?”** (a dish from a local catalogue of **203 dishes** across **15 cuisines**) or **“Nak makan dekat mana?”** (real nearby eateries discovered from OpenStreetMap via Overpass, with official Google Maps links). No account, no API key, no server, no AI API at runtime, RM0.

Created and maintained by **Danish Asyraf** (DanexLab).

> **Live app — v0.2.0 Public Beta:** <https://v3xxxx.github.io/danexlab-makanapamy/> · **Repository:** <https://github.com/V3XXXX/danexlab-makanapamy>
>
> **MakanApaMY v0.2.0 · Public Beta · DanexLab Experiment 001 · RM0.** Created and maintained by Danish Asyraf. Owner-approved publication (2026-12-31): location-first bilingual food assistant, exact public establishment destinations for Google Maps directions, honest Halal guidance, and unchanged user-GPS privacy. See [`docs/QA_REPORT.md`](docs/QA_REPORT.md), [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md) and [`CHANGELOG.md`](CHANGELOG.md).

![MakanApaMY home page on desktop](docs/screenshots/home-desktop.png)

| Dish recommendation | Place recommendation | Nearby (`/berdekatan`) | Mobile home |
| --- | --- | --- | --- |
| ![Recommendation result](docs/screenshots/home-result-desktop.png) | ![Place recommendation](docs/screenshots/home-place-desktop.png) | ![Nearby places](docs/screenshots/nearby-desktop.png) | ![Mobile home](docs/screenshots/home-mobile.png) |

More screens: [first-visit onboarding](docs/screenshots/onboarding-desktop.png), [dietary step](docs/screenshots/onboarding-diet-desktop.png), [settings](docs/screenshots/settings-desktop.png), [nearby on mobile](docs/screenshots/nearby-mobile.png), [onboarding on mobile](docs/screenshots/onboarding-mobile.png), [catalogue (desktop)](docs/screenshots/catalogue-desktop.png), [catalogue (mobile)](docs/screenshots/catalogue-mobile.png), [Food Passport](docs/screenshots/passport-desktop.png), [map](docs/screenshots/map-desktop.png), [about](docs/screenshots/about-desktop.png), [home tablet 768](docs/screenshots/home-tablet.png), [nearby tablet 768](docs/screenshots/nearby-tablet.png). Baseline captures of the live v0.1.0 home page: [390](docs/screenshots/before-v0.1.0-home-390.png), [768](docs/screenshots/before-v0.1.0-home-768.png), [1440](docs/screenshots/before-v0.1.0-home-1440.png). The social preview card is at [`docs/social-preview.png`](docs/social-preview.png) (1280×640).

## What it does

- **Location-first onboarding (v0.2)** — first visit asks “Kau dekat mana sekarang?”: use current location (geolocation only after a click), pick from a local list of ~47 Malaysian towns, or continue without. Then asks “Pilihan makanan kau?” with **Halal / Non-Halal / Semua** — never inferred and never preselected. Both choices are remembered locally and editable in Settings.
- **Two recommendation modes, one primary CTA** — **Nak makan apa?** recommends a dish from the local catalogue; **Nak makan dekat mana?** finds real nearby restaurants, fast food, cafés, food courts, bakeries, ice-cream shops and hawker stalls via Overpass. One button: **“Pilih makanan aku” / “Pick my food”**.
- **Honest dietary preference** — Halal mode only includes dishes whose recorded ingredients contain no non-halal items (and excludes variable-recipe dishes unless the user explicitly opts into community-reported data); Non-Halal only includes dishes explicitly tagged with pork, wild boar or alcohol; Semua shows everything. Establishment statuses are `verified_halal` (none currently sourced), `reported_halal` (only from OSM `diet:halal=yes`, community-reported — never JAKIM certification), `non_halal` (explicit `diet:halal=no`) and `unknown`. Never inferred from names, brands, cuisine or ethnicity.
- **Budget bands** — Bawah RM5, RM5–RM10, RM10–RM20, RM20–RM40, Bebas, plus optional radius (1/3/5/10 km) for nearby places and cuisine discovery chips. Dish prices are estimates; **establishments never get a fabricated menu price** (shown as unknown).
- **203-dish catalogue, 15 cuisines** — the 166 Malaysian dishes preserved from v0.1 plus 37 international, fast-food, café, bakery, dessert and vegetarian dishes. Every dish has Malay + English copy, estimated price range, sources, and a licensed Wikimedia Commons photo (83) or the original fallback illustration (120).
- **Real nearby discovery, no invented facts** — single Overpass endpoint, bounded `around` queries, Haversine approximate distance (labelled ≈), sorting by Recommended / Nearest / Cuisine / Dietary, local kind/cuisine filters, timeout, cache and offline handling. Stale cache is **never** presented as live; offline searches refuse to call the network.
- **Official Google Maps links** — “Cari di Google Maps” on dish results, place results and empty/error states uses only Google's documented keyless Maps URLs (`google.com/maps/search/?api=1` and `/maps/dir/?api=1`), location-aware search uses 2-decimal coarse coordinates around the user/place with a `Malaysia` fallback when no location is stored. Directions links are destination-only and preserve the establishment's **original public OpenStreetMap coordinates** as the destination (never rounded to 2 d.p., and never the user's GPS). No embedded map, no unofficial Google endpoints, no API key.
- **Preserved v0.1 features** — catalogue search/sort/filter, Leaflet map, favourites, Food Passport, share card (PNG download, copy text, Web Share), weather via Open-Meteo with manual fallback, bilingual MS/EN, light/dark/system theme, installable PWA with offline deep hash routes, accessible keyboard flows and reduced-motion support. Old routes (`/katalog`, `/peta`, `/simpanan`, `/pasport`, `/tentang`) still work; new routes are `/berdekatan` and `/tetapan`.
- **Simplified navigation** — four primary destinations (Home, Explore `/katalog`, Nearby `/berdekatan`, Saved `/simpanan`) with a mobile bottom nav; Map, Passport, About and Settings live under a secondary “More” menu. Settings has location, dietary preference, local data clearing and privacy details.

## Honest data and Halal status

- Prices are **estimates in MYR**, shown as ranges labelled “anggaran / estimate”. They are not verified menu prices.
- Recipe-level dietary guidance describes typical ingredients/preparation and is **not** halal certification, allergy or medical advice. Dishes whose recipes vary (e.g. char kway teow, nasi goreng) are marked `variable` and excluded from strict Halal mode.
- OSM `diet:halal=yes` is **community-reported** and shown separately; it is never described as JAKIM-verified. Halal mode excludes unknown and non-halal places and explains why results can be thin, with a link to the official JAKIM Halal Malaysia directory (<https://www.halal.gov.my/>) and a Google Maps search fallback. Google Maps search results are explicitly labelled as **not official halal certification** (generic restaurant searches, no implied halal status, JAKIM link shown alongside); OSM community tags remain opt-in only.
- No record invents halal certification, nutrition facts, restaurant ratings, menus, opening hours or “open now” status. Price/menu fields are shown as unknown for establishments.
- Every dish lists at least one Wikipedia or Wikimedia Commons reference; the source check validates schema offline and live reachability.
- Food photos come **only** from Wikimedia Commons under an accepted free licence (CC0, public domain, CC BY, CC BY-SA). Author, licence and source URL are stored for every photo and listed in [`docs/CREDITS.md`](docs/CREDITS.md) and in the app.

Current dataset: **203 dishes** (167 Malaysian incl. 1 vegetarian, plus 36 international/fast-food/café/bakery/dessert), **15 cuisines**, 83 Wikimedia Commons photos, 120 fallback illustrations, all 16 states/federal territories represented, 9 categories, 20 variable-recipe and 21 contains-non-halal guidance entries.

## Privacy

- No analytics, no cookies, no fingerprinting, no third-party scripts, no external fonts or CDNs.
- Onboarding state, location, dietary preference, favourites, passport, saved places and bounded API caches live in LocalStorage under the `danex.makanapamy.v1.*` prefix.
- Geolocation is requested **only after an explicit click**. Coordinates are stored and sent only rounded to 2 decimal places. A fresh GPS fix's precise coordinates are kept **in memory only** for the current session to improve nearby distance display/sorting, and are discarded on manual selection, clearing location, reset or reload; they are never written to LocalStorage, URLs or API requests. Google Maps directions destinations use only the public establishment coordinates returned by OpenStreetMap; the user's precise GPS fix is never placed in any link.
- Runtime requests go only to Open-Meteo (weather), the single Overpass endpoint `overpass-api.de` (nearby places), Nominatim `nominatim.openstreetmap.org` (reverse geocode only after an explicit “use current location” action, cached 30 days, no autocomplete) and OpenStreetMap tile servers (map), constrained by the production Content Security Policy. Google Maps is opened only when the user clicks a link; no request is made to Google by the app itself.
- Share cards are rendered locally in the browser; Web Share is used only on an explicit click.
- **Google Places API is intentionally disabled by default** (`GOOGLE_PLACES_ENABLED = false`) and no key or billing account exists. Enabling it would require owner approval and a paid Google Cloud billing account, which conflicts with the RM0 rule; the architecture is documented so it can be added later behind that approval.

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
npm run typecheck         # tsc project build check
npm run lint              # ESLint, zero warnings allowed
npm run test              # Vitest unit + integration tests
npm run test:e2e          # Playwright E2E against the production build at a subpath
npm run verify            # typecheck + lint + test + build + data/image/licence/repo audits
npm run audit:data        # dataset schema, counts, states, attribution, sources, halal guidance
npm run audit:images      # image files, WebP dimensions, credits
npm run audit:licences    # font and dependency licence inventory
npm run audit:repo        # pre-release secrets, private data, required files, git hygiene
npm run fetch:sources     # validate sources offline, or live HTTP reachability without --offline
npm run smoke:live        # bounded live smoke of Open-Meteo, Nominatim, Overpass, Google Maps URLs, new dish sources
npm run check:live-nearby # bounded live production 3 km Overpass query for KL, Petaling Jaya, Kuala Terengganu (3 requests, 35 s apart)
npm run screenshots       # regenerate docs/screenshots/ and docs/social-preview.png from the local build
npm run screenshots:review# full-page final-review screenshots using recorded live Overpass responses
npm run screenshots:before# capture the live v0.1.0 baseline home at 390/768/1440 (read-only)
npm run lighthouse        # mobile Lighthouse against the built subpath
```

`npm run screenshots` and `npm run lighthouse` regenerate local reports under the gitignored `docs_dev/` folder and screenshots under `docs/screenshots/`; server ports can be overridden with `SCREENSHOT_PORT` / `LIGHTHOUSE_PORT`.

## Testing and quality evidence

All results are measured and recorded in [`docs/QA_REPORT.md`](docs/QA_REPORT.md). Summary from the v0.2.0 verification run (2026-12-31, including the final corrections and the post-deploy smoke):

- TypeScript project check and ESLint pass with zero warnings; production build succeeds.
- **174 Vitest unit + integration tests passed** across 14 files (recommendation engine, halal guidance, location, place recommendation incl. in-memory precise distance, Google Maps links, Overpass client, weather, storage, catalogue, pages, app shell, map, home, nearby incl. progressive reveal).
- **57 Playwright E2E tests passed** against the production build served at `/danexlab-makanapamy/`: 51 desktop and 6 mobile (390×844), covering onboarding flows, GPS rounding and denial, dietary/budget/cuisine filters, dish and place recommendation modes, Halal opt-in, nearby discovery, sorting/filtering, radius/location invalidation, Overpass failure/empty/offline states, Settings, saved places, old and new routes, PWA offline, and axe scans with **0 serious/critical violations**.
- **Lighthouse mobile** (simulated throttling, production subpath): fresh-profile onboarding gate **100 / 100 / 100 / 100**; seeded returning-user home **86 / 100 / 100 / 100** (FCP/LCP 0.8 s, TBT 570 ms, CLS 0.036); seeded returning-user `/berdekatan` **90 / 100 / 100 / 100** (FCP/LCP 0.8 s, TBT 410 ms, CLS 0.047). The returning-home TBT is the only score below 90; see the QA report for scope and limitations.
- Dataset audits pass: **203 dishes** (83 Commons photos, 120 fallbacks), 286 references across 272 unique URLs, live reachability verified for all 272, `audit:images` and `audit:licences` pass.
- Bounded live API smoke (`npm run smoke:live`): 5/5 passed — Open-Meteo forecast, Nominatim reverse geocode with rounded coordinates and identifying User-Agent, single-endpoint Overpass bounded query, official Google Maps URL format, and 37/37 new dish source URLs reachable.
- Bounded live production query check (`npm run check:live-nearby`): exact production 3 km query, 3 single-endpoint POSTs (35 s apart) for Kuala Lumpur, Petaling Jaya and Kuala Terengganu all returned HTTP 200 (120/120/97 raw elements → 60/60/60 named places, 180 total); Google Maps search + directions URLs for 9 actual returned places passed official-format checks with **exact unrounded OSM establishment coordinates** as directions destinations, and the first Kuala Lumpur link pair returned HTTP 200.
- `npm audit --omit=dev` reports 0 vulnerabilities. Full `npm audit` reports 4 moderate dev-only findings in `glob`/`minimatch` via `vite-plugin-pwa` → `workbox-build`; 0 high/critical.
- Visual captures: 15 post-deployment live production captures (desktop 1440×900 + mobile 390×844 @2x) in `docs/screenshots/live-v0.2/`, 12 full-page final-review screenshots in `docs/screenshots/final-review/` (nearby states use recorded live Overpass responses), 19 earlier viewport screenshots, 3 baseline captures of the live v0.1.0 home and a freshly rendered 1280×640 social preview. No horizontal overflow at 390px or 1440px in E2E checks.
- **Publication:** owner-approved push, fast-forward merge to `main`, annotated tag `v0.2.0`, GitHub Actions CI (run 52941823749, success), GitHub Pages deployment (run 52941839376, success), GitHub Release `v0.2.0` and repository metadata update completed on 2026-12-31.
- **Post-deploy smoke on the live site:** 37/37 production browser checks passed (onboarding, returning user, dietary filters, live Overpass nearby discovery, fast-food filter, exact Google Maps directions + HTTP 200 HEAD, strict Halal JAKIM/disclaimer, offline catalogue, mobile 390 px, CSP, hash subpath routing), 0 console errors, 0 page errors; service-worker upgrade from v0.1.0-rc.1 to v0.2.0 passed 8/8; post-deploy bounded `smoke:live` passed 5/5. 15 live production screenshots are in `docs/screenshots/live-v0.2/`. See `docs/QA_REPORT.md` §12.

See [`docs/QA_REPORT.md`](docs/QA_REPORT.md) for commands, environment, measured outputs, live API smoke details, baseline evidence and known limitations.

## Deploying to GitHub Pages

The build uses relative asset paths (`base: './'`) and hash routing, so the same `dist/` works at a domain root or at `https://<user>.github.io/danexlab-makanapamy/`. MakanApaMY **v0.2.0 Public Beta** is published at <https://v3xxxx.github.io/danexlab-makanapamy/> (tag `v0.2.0`, owner-approved on 2026-12-31).

The deployment is owner-gated and never deploys on push:

1. Owner reviews and approves v0.2.0 on `feature/v0.2-location-first`.
2. Merge/push to `main` (CI runs automatically).
3. In GitHub, open **Actions → Deploy to GitHub Pages → Run workflow** (`workflow_dispatch`).
4. The workflow runs `npm run verify`, builds `dist/` and deploys it with the official GitHub Pages actions.
5. After deployment, verify the subpath, manifest, service-worker scope, offline deep-route reload, onboarding, nearby live search and credits, as recorded in [`docs/QA_REPORT.md`](docs/QA_REPORT.md).

To run the same production build locally at a GitHub Pages-style subpath: `npm run build && npm run preview:subpath`.

## Project structure

```text
src/
  components/   Layout, onboarding, location controls, roulette, recommendation/establishment cards, filters, share, weather, map UI
  data/         foods.json (203 dishes), locations.ts (manual Malaysian towns), typed accessors, modes/states/meta
  lib/          recommendation engine, halal guidance, place recommendation, places (Overpass), location (GPS + Nominatim),
                mapsLinks (official Google Maps URLs), placeProviders (Google Places disabled), i18n, weather, storage, format, PWA helpers
  pages/        Home, Nearby (/berdekatan), Settings (/tetapan), Catalogue, Map, Favourites, Passport, About, NotFound
  sw.ts         custom Workbox service worker (precache + runtime caches, network-only APIs)
public/         food WebP photos + fallback SVG, self-hosted fonts + licences, icons, brand marks
scripts/        catalogue build, image fetch/optimise, audits, subpath server, screenshots, Lighthouse, API smoke
tests/          unit, integration and Playwright E2E specs
docs/           requirements, architecture, research, design system, credits, QA report, release checklist, licence inventory
.github/        CI, owner-gated Pages deploy, issue/PR templates, labels
```

Planning checkpoints in `docs_dev/` are local-only and excluded from version control.

## AI-assisted development disclosure

MakanApaMY was built with substantial **AI-assisted development** using an OpenCode coding agent with project-local DanexLab specialist roles, under the direction and final review of the human owner, Danish Asyraf. AI assisted with code, tests, documentation, translation drafts, image verification scripts and catalogue curation. Every food fact, price estimate, source link and image licence is checked by validation scripts and audited against Wikimedia Commons metadata; live link checks verify reference URLs. Halal guidance is deliberately conservative and never claims certification. AI can make mistakes: please report inaccuracies via the issue templates. See [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md). No AI API is called at runtime.

## Licence, credits and branding

- Code: MIT License — see [`LICENSE`](LICENSE).
- Food photos: Wikimedia Commons, CC0 / public domain / CC BY / CC BY-SA — full attribution in [`docs/CREDITS.md`](docs/CREDITS.md).
- Third-party services, fonts and open-source packages: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), [`docs/RESEARCH.md`](docs/RESEARCH.md) and [`docs/LICENCE_INVENTORY.md`](docs/LICENCE_INVENTORY.md).
- The DanexLab and MakanApaMY names, logos, poster artwork and taglines are brand identity and are not licensed for confusing reuse — see [`BRANDING.md`](BRANDING.md).
- Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Map data and nearby place data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL). Reverse geocoding by [Nominatim](https://nominatim.openstreetmap.org/) (explicit action only). Photos from [Wikimedia Commons](https://commons.wikimedia.org/). “Google Maps” links use Google's official Maps URL scheme; Google Maps is a trademark of Google LLC. Halal reference link: [JAKIM Halal Malaysia](https://www.halal.gov.my/).

## Contributing

Corrections to dish facts, sources, prices, translations, accessibility and code are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) and [`SECURITY.md`](SECURITY.md) first. Released under the MIT License; brand assets remain subject to [`BRANDING.md`](BRANDING.md).

## Maintainer

**Danish Asyraf** — creator and maintainer, [DanexLab on GitHub](https://github.com/V3XXXX). MakanApaMY is DanexLab Experiment 001.
