# AI-assisted development disclosure

MakanApaMY is honest about how it was built. This page explains what AI did, what the human owner is responsible for, and what the app does **not** do with AI.

## Summary

- **The app uses no AI at runtime.** Recommendations are deterministic rules over a local JSON catalogue. There is no LLM, ML model, external AI API, prompt or paid service in the production bundle.
- **AI assisted development.** Code, tests, documentation, translation drafts, asset scripts and catalogue curation were produced with substantial AI assistance using an OpenCode coding agent with project-local DanexLab specialist roles (lead, research, UI, API, QA, art director, release).
- **Human direction and responsibility.** The project owner, **Danish Asyraf** (DanexLab), set the scope, non-negotiables and decisions, and is responsible for reviewing and approving anything published or deployed.
- **Automated checks guard facts and licences.** Schema audits, image/credit audits, licence inventory, live source-URL checks, unit/integration/E2E tests, accessibility scans and repo audits are run and recorded in [`QA_REPORT.md`](QA_REPORT.md). AI mistakes can still exist; reports are welcome.

## What AI assisted with

- Scaffolding and implementing the React + TypeScript + Vite + Tailwind PWA.
- Drafting the deterministic recommendation engine, modes, storage, weather/Overpass clients and tests.
- Drafting bilingual Malay/English UI copy, dish descriptions and documentation.
- Writing scripts to fetch Wikimedia Commons metadata, build the catalogue, optimise images, audit licences/attribution, capture screenshots and run Lighthouse.
- Suggesting candidate dishes, metadata and reference links, which were then validated by the automated audits (including HTTP reachability checks of every unique reference URL at release time).

## What AI did not do

- It did not invent or alter user statistics, download counts, stars, ratings or testimonials. None are published.
- It did not generate food photos. Dish photos are real Wikimedia Commons files under free licences with author/licence/source metadata; dishes without an accepted photo use the original fallback illustration.
- It did not create fake test results. Results in the README and QA report are copied from actual command runs.
- It did not and cannot certify halal status, nutrition or medical suitability. The app explicitly avoids those claims.
- It did not make publishing, pushing or deployment decisions. Those remained owner-gated; the owner explicitly approved publication under the `V3XXXX` GitHub account and the GitHub Pages deployment on 2026-12-31.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Incorrect dish description, state association or translation | Bilingual human-reviewable source fragments, data audit, issue template for corrections, source links on every dish |
| Wrong or dead reference URL | `npm run fetch:sources` schema check plus live HTTP reachability check over every unique URL; 404 pages replaced with relevant existing articles |
| Wrong image licence or missing credit | Automated Commons licence allow-list, credit/metadata checks, `audit:images`, `audit:repo` coverage check of all photos in `docs/CREDITS.md` |
| Price mistaken for a real menu price | Every price labelled as an estimate; README, About page and UI disclaimers |
| AI hallucinated code or regressions | Typecheck, ESLint, 174 unit/integration tests (14 files), 57 Playwright E2E tests, axe scans, build, offline PWA and service-worker upgrade tests, post-deploy production smoke 37/37 (v0.2.0 Public Beta; v0.1.0-rc.1 baseline was 122 tests / 31 E2E) |
| Privacy or secret leak | Strict CSP, no analytics, no runtime AI, `audit:repo` scans for credentials, emails and machine paths |

## Tools

Development used an AI coding agent (OpenCode) running large language model assistance in the editor/terminal, plus open-source tools: Vite, TypeScript, React, Tailwind CSS, Vitest, Testing Library, Playwright with axe-core, Lighthouse, Sharp, ESLint and Node.js.

## Publication

The public repository and GitHub Pages deployment were created after explicit owner approval of the destination account, push and deployment. **v0.2.0 Public Beta** was published on 2026-12-31 after explicit owner approval of the final corrections (exact Google Maps establishment destinations, Halal-mode non-certification disclaimer) and release positioning. The live URL, CI/deployment runs, GitHub Release and post-deploy verification are recorded in [`QA_REPORT.md`](QA_REPORT.md) §9/§12 and [`RELEASE_CHECKLIST.md`](RELEASE_CHECKLIST.md).

No third-party AI provider credentials, paid AI subscriptions or API keys are required to run, build or test the app.

## Corrections

If you find an inaccuracy in data, copy, a source link or attribution, please open a **Data correction** issue with a reliable reference. Corrections take priority over new features.
