# AGENTS.md — MakanApaMY (DanexLab Experiment 001)

This file is the operating contract for every human or AI contributor in this repository. Read it before changing code.

## Mission

MakanApaMY is a free, static, bilingual (Bahasa Melayu Malaysia + English) Malaysian food discovery and rule-based recommendation app. It helps Malaysians — especially students and young adults — answer “Makan apa hari ini?” without an account, an API key, or a server.

Tagline: **Solving Malaysia's most unnecessary national crisis.**

## Non-negotiables

- **Budget RM0.** No paid services, paid APIs, cloud databases, mandatory sign-ups, or credit-card trials.
- **Static first.** The production build must work from GitHub Pages at a repository subpath with relative asset paths.
- **No secrets.** Never commit `.env` files, tokens, keys, or credentials. The app needs none.
- **Privacy.** Geolocation is requested only after a clear user action. Coordinates are sent only to Open-Meteo (weather) and Overpass (nearby places), never to analytics. Preferences stay in LocalStorage.
- **Honest data.** Prices are clearly labelled estimates in MYR. Do not invent halal certification, nutrition facts, or verified origins. Dietary tags describe ingredients or typical preparation, not certification.
- **Attribution.** Food photos come only from Wikimedia Commons with an accepted free licence (CC0, public domain, CC BY, CC BY-SA). Keep author, licence, and source URL for every photo. Use the neutral fallback illustration otherwise.
- **No AI API at runtime.** Recommendations are deterministic, testable rules.
- **Accessibility.** Mobile-first, semantic HTML, keyboard operable, visible focus, reduced-motion support, AA colour contrast on functional text.
- **No fabricated test results.** Only mark a check passed after actually running it and seeing it pass.

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · Lucide React · Motion for React · React Router (hash routing for static hosting) · Leaflet + OpenStreetMap · Vitest + Testing Library · Playwright · ESLint · vite-plugin-pwa (custom service worker) · Sharp for image optimisation.

## Map

| Path | Purpose |
| --- | --- |
| `src/data/foods.json` | Canonical local food catalogue (≥100 dishes, bilingual, with attribution) |
| `src/data/*.ts` | Typed loaders, states, modes and static metadata |
| `src/lib/recommend.ts` | Deterministic scoring, filters, modes and roulette selection |
| `src/lib/weather.ts` | Open-Meteo client, WMO code mapping, timeout + fallback |
| `src/lib/places.ts` | Overpass client with endpoint rotation, throttle, cache and fallback |
| `src/lib/storage.ts` | Versioned LocalStorage helpers (favourites, passport, preferences) |
| `src/lib/i18n.ts` | MS/EN copy and helpers |
| `src/components/` | Brand, layout, cards and feature UI |
| `src/pages/` | Landing, catalogue, map, favourites, passport, about |
| `public/food/` | Optimised WebP photos + fallback illustration |
| `public/fonts/` | Self-hosted OFL WOFF2 fonts |
| `scripts/` | Reproducible asset, data and audit scripts |
| `tests/` | Unit/integration tests, E2E specs, fixtures |
| `docs/` | Research, architecture, design system, credits, checkpoints |
| `docs_dev/` | Planning-progress files (`task_plan.md`, `findings.md`, `progress.md`) |
| `.opencode/agents/` | Project-local DanexLab agent roles |
| `.opencode/skills/` | Project-local audit skills |

## Commands

```bash
npm run dev               # local dev server
npm run typecheck         # tsc --noEmit
npm run lint              # ESLint
npm run test              # Vitest run
npm run test:e2e          # Playwright end-to-end
npm run build             # production build to dist/
npm run preview           # preview production build
npm run verify            # typecheck + lint + test + build + audits
npm run audit:data        # dataset schema/count/state/attribution checks
npm run audit:images      # image file + WebP + credit checks
npm run audit:licences    # font/dependency licence inventory
npm run screenshots       # Playwright screenshots into docs/screenshots/
npm run lighthouse        # Lighthouse against built subpath preview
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
