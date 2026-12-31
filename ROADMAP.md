# Roadmap / Hala tuju

MakanApaMY is a volunteer, RM0 project. This roadmap is a direction, not a promise of dates or delivery. Priorities may change based on maintainer time, community reports and whether a change keeps the app free, static, private and honest.

## Now — release candidate 0.1.x

- Verified local release candidate: 166 dishes, licensed photos, bilingual UI, deterministic engine, modes, weather, map, favourites, Food Passport, share cards, PWA/offline support.
- Public repository preparation: MIT licence, community docs, issue/PR templates, CI, owner-gated Pages deploy workflow.
- Public hosting and a live demo URL are **pending explicit owner approval** and a verified deployment.

## Next — polish before/after first public release

- Finish owner review of this release candidate and publish the repository (owner action).
- Deploy to GitHub Pages via manual `workflow_dispatch` and verify the live subpath, PWA install, service worker update and offline reload.
- Improve dish coverage where gaps remain, especially Sabah/Sarawak and Putrajaya-primary dishes, with verified references.
- Replace more fallback illustrations with appropriately licensed Wikimedia Commons photos where suitable images exist.
- Expand keyboard/screen-reader manual testing notes and cross-browser checks (Firefox, Safari/iOS).
- Add a lightweight contribution guide for reviewing photo licences and source links.

## Later — ideas, not commitments

- Additional optional filters (e.g. more granular spice level, dietary preferences) if they keep the engine deterministic and explainable.
- More share-card themes or layouts while staying within the brand system.
- Community-curated regional collections with sources, reviewed for accuracy.
- Offline map tile region download — only if it stays practical under the storage budget and respects OSM tile usage policy.
- More documented recipes/history links per dish, strictly with verified sources.

## Not planned

- Accounts, sign-ups, cloud sync or a database.
- Paid tiers, ads, affiliate links or sponsored recommendations.
- AI/LLM API calls at runtime; recommendations stay deterministic and testable.
- Verified halal certification claims or medical/nutrition advice.
- Native mobile apps or a backend server; the static PWA is the product.
- Third-party analytics or tracking.
- Replacing brand identity with unrelated branding in the official app.

## How to suggest a roadmap change

Open a feature request issue using the template and explain the user problem, who it helps and how it respects the non-negotiables in [`AGENTS.md`](AGENTS.md) (static, RM0, privacy, honest data, accessibility, attribution).
