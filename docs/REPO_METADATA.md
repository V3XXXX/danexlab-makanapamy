# Repository metadata checklist

Repository metadata applied on 2026-12-31 after explicit owner approval of publication and GitHub Pages deployment. Updated for the v0.2.0 Public Beta release (DanexLab Experiment 001, creator/maintainer Danish Asyraf, RM0).

## Basic details

| Field | Applied value |
| --- | --- |
| Owner | `V3XXXX` (authenticated GitHub account of the owner; brand/project is DanexLab) |
| Repository name | `danexlab-makanapamy` |
| Repository URL | `https://github.com/V3XXXX/danexlab-makanapamy` |
| Pages URL (verified) | `https://v3xxxx.github.io/danexlab-makanapamy/` |
| Description | `MakanApaMY - free, bilingual, location-first Malaysian food discovery PWA by DanexLab. 203 dishes, Halal/Non-Halal/All, real nearby places from OpenStreetMap, exact Google Maps directions, offline, RM0, no accounts, no runtime AI.` (applied on GitHub via `gh repo edit` on 2026-12-31) |
| Website | `https://v3xxxx.github.io/danexlab-makanapamy/` (verified live after the v0.2.0 Public Beta deployment, 2026-12-31) |
| Default branch | `main` |
| Visibility | Public (v0.1.0-rc.1 published baseline; v0.2.0 Public Beta published 2026-12-31 from tag `v0.2.0`, release commit `215a45c`; GitHub Release `v0.2.0` is latest) |
| Licence | MIT (`LICENSE`) |
| Topics | `bilingual`, `danexlab`, `food`, `leaflet`, `makanapamy`, `malaysia`, `malaysian-food`, `offline-first`, `open-source`, `pwa`, `react`, `tailwindcss`, `typescript`, `vite`, `location-first`, `openstreetmap`, `overpass-api`, `github-pages`, `experiment-001` (19 topics) |
| Social preview | **Manual owner step remaining:** upload [`docs/social-preview.png`](social-preview.png) (1280×640) under **Settings → General → Social preview** — GitHub has no REST API for this |
| Features | Issues on, Wiki off, private vulnerability reporting on, Sponsors off, Projects optional |

## About / README first lines

> MakanApaMY — a free, static, bilingual (BM/EN) Malaysian food discovery and recommendation PWA by DanexLab. 203 dishes across 15 cuisines, Halal/Non-Halal/All preference, real nearby places from OpenStreetMap, deterministic rules, licensed Wikimedia Commons photos, installable offline. Created and maintained by Danish Asyraf. No accounts, no analytics, no runtime AI, RM0.

## Community profile

- [x] README with description, screenshots, usage and credits
- [x] MIT licence
- [x] Code of conduct (`CODE_OF_CONDUCT.md`)
- [x] Contributing guide (`CONTRIBUTING.md`)
- [x] Security policy (`SECURITY.md`)
- [x] Issue templates under `.github/ISSUE_TEMPLATE/` and `config.yml`
- [x] Pull request template (`.github/pull_request_template.md`)
- [x] Repository topics and description configured on GitHub
- [ ] Social preview uploaded — **manual owner step** (file ready at `docs/social-preview.png`, 1280×640)
- [x] Private vulnerability reporting enabled via the repository API
- [ ] Branch protection / required checks for `CI` on `main` — optional, not configured

## Labels

All 16 labels in [`.github/labels.yml`](../.github/labels.yml) were applied with `gh label create --force`; the repository shows 19 labels including 3 remaining GitHub defaults (`duplicate`, `invalid`, `question`).

## Workflows

| Workflow | Trigger | Purpose | Verification |
| --- | --- | --- | --- |
| `.github/workflows/ci.yml` | `push` to `main`, pull requests, manual | Typecheck, lint, unit/integration tests, build, audits and Playwright E2E against the subpath build | Passed: v0.1 runs `52922484162`, `52923363469`, `52924333481`; v0.2.0 release run `52941823749` on `main` `215a45c` (success, 2026-12-31) |
| `.github/workflows/pages.yml` | `workflow_dispatch` only | Owner-gated GitHub Pages deployment from `dist/` after `npm run verify` | Passed: v0.1 runs `52922789356`, `52923661544`; v0.2.0 release run `52941839376` on `main` `215a45c` (success, 2026-12-31) |

Pages is configured with **Source: GitHub Actions** (`build_type: workflow`). Actions were upgraded to current majors (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`) to clear Node 20 action deprecation warnings.

## Release steps (completed after owner approval)

1. Reviewed `docs/QA_REPORT.md`, `docs/RELEASE_CHECKLIST.md` and `docs/social-preview.png`.
2. Owner explicitly approved publication and Pages deployment. Because the `danexlab` GitHub user/org does not exist and `gh` is authenticated as `V3XXXX`, the owner chose `V3XXXX/danexlab-makanapamy` and all repository links were updated before pushing.
3. Created public repository `V3XXXX/danexlab-makanapamy`; pushed `main` and annotated tag `v0.1.0-rc.1`.
4. `ci.yml` passed on GitHub Actions (`52922484162`), and again after workflow action upgrades (`52923363469`).
5. Set Pages **Source** to **GitHub Actions** (`build_type: workflow`), dispatched **Deploy to GitHub Pages** manually; runs `52922789356` and (after action upgrades) `52923661544` succeeded.
6. Verified the live subpath (HTTP 200 for HTML, manifest, service worker, icons and theme init; manifest `start_url: ./`; service worker scope `https://v3xxxx.github.io/danexlab-makanapamy/`; offline deep-route catalogue rendered; 0 console errors, 0 page errors, 0 responses ≥400; third-party hosts only `api.open-meteo.com` and `tile.openstreetmap.org`).
7. Added the verified Pages URL to repository homepage, README and package metadata; applied topics, labels and private vulnerability reporting.
8. **v0.2.0 Public Beta (2026-12-31):** after owner-approved final corrections (`ae6c1ee`) and release positioning commit (`215a45c`), pushed `feature/v0.2-location-first`, fast-forward merged into `main`, tagged and pushed annotated `v0.2.0`, dispatched Pages run `52941839376` and verified the live site; created GitHub Release `v0.2.0` (latest, published 2026-12-31T09:54:26Z) with notes from `docs/RELEASE_NOTES_v0.2.0.md`; updated description and 5 new topics; post-deploy smoke 37/37 and SW upgrade test 8/8 passed.

## Publication guardrails

- Before owner approval, `RELEASE_LOCAL_ONLY=true npm run audit:repo` enforced that no git remote existed (the default audit works with the published repository and CI checkouts).
- No live demo URL was claimed in the README before a verified deployment.
- No invented stars, downloads, user numbers or testimonials.
- No personal email addresses; use GitHub issues/advisories for contact.
- Brand usage terms remain in `BRANDING.md`.
