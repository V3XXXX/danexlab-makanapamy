# Task Backlog — MakanApaMY

Status: `[ ]` todo · `[~]` in progress · `[x]` done & verified · `[!]` blocked (reason)

## P0 — Foundations
- [x] B0.1 Workspace + toolchain inspection
- [x] B0.2 Official docs research → `docs/RESEARCH.md`
- [x] B0.3 Project agents + local skills
- [x] B0.4 AGENTS / requirements / architecture / backlog / acceptance / checkpoints
- [x] B0.5 Git init + baseline commit

## P1 — Art direction
- [x] B1.1 Design system doc (`docs/DESIGN_SYSTEM.md`)
- [x] B1.2 Wordmark, favicon SVG, PWA/apple icons, maskable icon
- [x] B1.3 Neutral fallback food illustration
- [x] B1.4 Self-hosted fonts + licences
- [x] B1.5 Brand UI primitives: stamp, tape, halftone, ticker, price tag, buttons

## P2 — Architecture
- [x] B2.1 Scaffold Vite + React + TS strict + Tailwind + ESLint
- [x] B2.2 PWA manifest + injectManifest service worker + update UX
- [x] B2.3 Hash routes + layout shell + error boundary + skip link
- [x] B2.4 CSP + `.nojekyll` + relative asset base

## P3 — Dataset
- [x] B3.1 Curate ≥100 dishes (Malay, Chinese, Indian, Peranakan, Sabah, Sarawak) bilingual
- [x] B3.2 Fetch accepted-licence Commons images, optimise WebP, credits
- [x] B3.3 Contact-sheet review + replace/fallback mismatches
- [x] B3.4 Data + image attribution audits

## P4 — Product
- [x] B4.1 Design tokens, themes, typography, layout, i18n provider
- [x] B4.2 Landing hero + random CTA + roulette animation + result card
- [x] B4.3 Filter panel (budget, meal, state, mood, dietary, category)
- [x] B4.4 Modes: Pokai, Student, Baru Gaji, Hujan, Diet Esok, Cuaca
- [x] B4.5 Weather widget + Open-Meteo + fallback manual selector
- [x] B4.6 Recommendation card + share card canvas/download/Web Share/copy
- [x] B4.7 Catalogue: search/filter/sort/load more/detail modal/credits
- [x] B4.8 Map: permission gate, Leaflet, Overpass nearby, fallback list, radius
- [x] B4.9 Favourites page + localStorage + quick toggle
- [x] B4.10 Food Passport by state + progress + stamps
- [x] B4.11 About/privacy/credits page
- [x] B4.12 Mobile nav, theme switch, language switch, install prompt

## P5 — QA
- [x] B5.1 Unit tests (engine, modes, weather mapping, places parsing, storage, i18n, format)
- [x] B5.2 Integration tests (app render, filters→result, favourites, passport, language switch)
- [x] B5.3 E2E: landing/roulette/filters/modes/catalogue/favourites/passport/share/theme/lang
- [x] B5.4 E2E: map fallback + API failure simulation + offline mode
- [x] B5.5 Responsive mobile/tablet/desktop checks
- [x] B5.6 Accessibility (axe + keyboard + reduced motion)
- [x] B5.7 Production build + subpath serving test
- [x] B5.8 Attribution + licence + dependency security audits
- [x] B5.9 Lighthouse on built subpath (record actual scores)

## P6 — Release
- [x] B6.1 Screenshots desktop + mobile (real build)
- [x] B6.2 README + credits + privacy + deployment instructions
- [x] B6.3 LICENSE (MIT) + third-party notices
- [x] B6.4 CI + owner-gated Pages workflow
- [x] B6.5 Release checklist completed with real results
- [x] B6.6 Git commits + local RC tag (no push)

## Release candidate note (2026-12-31)

Historical note: v0.1.0-rc.1 was subsequently published after explicit owner approval. **v0.2.0 Public Beta** is now published at <https://v3xxxx.github.io/danexlab-makanapamy/> from tag `v0.2.0` (2026-12-31); see `docs/QA_REPORT.md` §9/§12 and `docs/RELEASE_CHECKLIST.md` §10-11 for CI, deployment, GitHub Release, metadata and post-deploy verification.
