# AGENTS.md — MakanApaMY (DanexLab Experiment 001)

This file is the operating contract for every human or AI contributor in this repository. Read it before changing code.

## Mission

MakanApaMY is a free, static, bilingual (Bahasa Melayu Malaysia + English) Malaysian food discovery and rule-based recommendation app. It helps Malaysians — especially students and young adults — answer “Makan apa hari ini?” without an account, an API key, or a server. Since v0.2 it is location-first and offers two modes: “Nak makan apa?” (dishes) and “Nak makan dekat mana?” (real nearby establishments from OpenStreetMap), with an explicit Halal / Non-Halal / Semua preference.

Tagline: **Solving Malaysia's most unnecessary national crisis.**

## Non-negotiables

- **Budget RM0.** No paid services, paid APIs, cloud databases, mandatory sign-ups, or credit-card trials.
- **Static first.** The production build must work from GitHub Pages at a repository subpath with relative asset paths.
- **No secrets.** Never commit `.env` files, tokens, keys, or credentials. The app needs none.
- **Privacy.** Geolocation is requested only after a clear user action. Coordinates are rounded to 2 decimal places and sent only to Open-Meteo (weather), the single Overpass endpoint (nearby places) and Nominatim (reverse geocode after explicit GPS action, never autocomplete), never to analytics. Google Maps opens only on an explicit link click. Preferences stay in LocalStorage.
- **Honest data.** Prices are clearly labelled estimates in MYR. Do not invent halal certification, nutrition facts, restaurant ratings, menus, opening hours, `open now` status, menu prices for establishments, or verified origins. Dietary tags and halal guidance describe ingredients or typical preparation, not certification. OSM `diet:halal=yes` is community-reported only and never JAKIM-verified; never infer halal/non-halal status from names, brands, cuisine, ethnicity or absence of tags.
- **RM0 + no Google Places billing.** Official keyless Google Maps URLs only. The Google Places adapter stays disabled (`GOOGLE_PLACES_ENABLED = false`) with no key and no billing account unless the owner explicitly approves a paid service.
- **Attribution.** Food photos come only from Wikimedia Commons with an accepted free licence (CC0, public domain, CC BY, CC BY-SA). Keep author, licence, and source URL for every photo. Use the neutral fallback illustration otherwise.
- **No AI API at runtime.** Recommendations are deterministic, testable rules.
- **Accessibility.** Mobile-first, semantic HTML, keyboard operable, visible focus, reduced-motion support, AA colour contrast on functional text.
- **No fabricated test results.** Only mark a check passed after actually running it and seeing it pass.

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · Lucide React · Motion for React · React Router (hash routing for static hosting) · Leaflet + OpenStreetMap · Vitest + Testing Library · Playwright · ESLint · vite-plugin-pwa (custom service worker) · Sharp for image optimisation.

## Map

| Path | Purpose |
| --- | --- |
| `src/data/foods.json` | Canonical local food catalogue (203 dishes, 15 cuisines, bilingual, with attribution, cuisine + halalGuidance) |
| `src/data/locations.ts` | Manual Malaysian town list for location selection (~47 towns, coarse coordinates) |
| `src/data/*.ts` | Typed loaders, states, modes and static metadata |
| `src/lib/recommend.ts` | Deterministic scoring, hard dietary preference, budget bands, cuisine, modes and roulette selection |
| `src/lib/halal.ts` | Halal guidance derivation, dish inclusion rules and establishment dietary status helpers |
| `src/lib/location.ts` | Coarse location rounding, geolocation error handling, Nominatim reverse geocode (cached 30 days) |
| `src/lib/placeRecommend.ts` | Establishment filtering, sorting, distance and place recommendation |
| `src/lib/places.ts` | Overpass client: single endpoint, bounded query, brands/dietary from tags, throttle, cache, fallback |
| `src/lib/mapsLinks.ts` | Official keyless Google Maps search + directions URL builders |
| `src/lib/placeProviders.ts` | Provider registry; Google Places disabled by default (RM0) |
| `src/lib/weather.ts` | Open-Meteo client, WMO code mapping, timeout + fallback |
| `src/lib/storage.ts` | Versioned LocalStorage helpers (onboarding, location, dietary preference, favourites, passport, saved places) |
| `src/lib/i18n.ts` | MS/EN copy and helpers |
| `src/components/` | Brand, layout, onboarding, location controls, cards (dish + establishment) and feature UI |
| `src/pages/` | Home (modes A/B), Nearby `/berdekatan`, Settings `/tetapan`, catalogue, map, favourites, passport, about |
| `public/food/` | Optimised WebP photos + fallback illustration |
| `public/fonts/` | Self-hosted OFL WOFF2 fonts |
| `scripts/` | Reproducible asset, data, audit, live smoke (`smoke-v02.mjs`), before/after screenshot and Lighthouse scripts |
| `tests/` | Unit/integration tests, E2E specs, fixtures |
| `docs/` | Research, architecture, design system, credits, checkpoints |
| `docs_dev/` | Planning-progress files (`task_plan.md`, `findings.md`, `progress.md`) |
| `.opencode/agents/` | Project-local DanexLab agent roles |
| `.opencode/skills/` | Project-local audit skills |

## Commands

```bash
npm run dev               # local dev server
npm run typecheck         # tsc project check
npm run lint              # ESLint (zero warnings)
npm run test              # Vitest run (14 files / 172 tests)
npm run test:e2e          # Playwright end-to-end (57 tests; rebuilds + serves subpath on :4173)
npm run build             # production build to dist/
npm run preview:subpath   # serve dist/ at /danexlab-makanapamy/
npm run preview           # preview production build
npm run verify            # typecheck + lint + test + build + audits
npm run audit:data        # dataset schema/count/state/attribution/halal-guidance checks
npm run audit:images      # image file + WebP + credit checks
npm run audit:licences    # font/dependency licence inventory
npm run audit:repo        # secrets, private data, required files, git hygiene
npm run fetch:sources     # source schema offline; live reachability without --offline
npm run smoke:live        # bounded real-API smoke (Open-Meteo, Nominatim, Overpass, Maps URLs, new sources)
npm run screenshots       # v0.2 screenshots + 1280×640 social preview from local build
npm run screenshots:before# read-only captures of the live v0.1.0 baseline home
npm run lighthouse        # Lighthouse mobile against built subpath preview
```

## Workflow rules

1. Read `docs_dev/task_plan.md` and `docs_dev/progress.md` before resuming.
2. Work in small, reversible steps. Update the plan after every phase.
3. Prefer deterministic data and rules over network calls. Every network feature needs timeout, cache, and graceful fallback.
4. Log errors and their fixes in `docs_dev/task_plan.md`.
5. Do not install third-party skills without owner approval. Project-local skills live only under `.opencode/skills/`.
6. Do not create a public repository, push, deploy, or purchase anything without explicit owner approval.
7. Before release, complete `docs/RELEASE_CHECKLIST.md` with real command outputs.

## Agent roster

Project-local roles are defined in `.opencode/agents/`. The lead agent orchestrates; specialists own their lane:

- `danex-lead` — scope, sequencing, integration, checkpoints
- `danex-art-director` — visual identity, typography, motion, brand review
- `danex-ui` — accessible React UI, responsive behaviour, PWA shell
- `danex-api` — weather, maps, Overpass, caching, fallbacks, privacy
- `danex-research` — verified food data, licences, attribution, sources
- `danex-qa` — tests, accessibility, performance, failure simulation
- `danex-release` — docs, CI, GitHub Pages packaging, release gate

## Definition of done

A feature is done only when: it works on mobile and desktop, has MS + EN copy, is keyboard-accessible, handles failure/offline states, has tests where logic is non-trivial, does not regress typecheck/lint/tests/build, and its docs/checkpoint are updated.
