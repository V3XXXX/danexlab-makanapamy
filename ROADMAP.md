# Roadmap / Hala tuju

MakanApaMY is a volunteer, RM0 project. This roadmap is a direction, not a promise of dates or delivery. Priorities may change based on maintainer time, community reports and whether a change keeps the app free, static, private and honest.

## Now — v0.2.0 local release candidate (owner review pending)

- Location-first, dual-mode assistant: onboarding (location + Halal/Non-Halal/All), “Nak makan apa?” dish recommendations and “Nak makan dekat mana?” real nearby places from OpenStreetMap (single Overpass endpoint), budget bands, radius, cuisine discovery, official Google Maps links, Settings, Nearby page.
- 203 dishes across 15 cuisines; 83 licensed Commons photos + 120 fallback illustrations; Arabic-style honest halal guidance and community-reported-only establishment statuses.
- Verified locally (172 Vitest, 57 Playwright, Lighthouse 100/100/100/100 fresh entry, live API smoke 5/5); **not pushed, merged or deployed** — blocked on explicit owner approval.
- v0.1.0-rc.1 remains the published baseline at <https://v3xxxx.github.io/danexlab-makanapamy/>.

## Next — owner review and publication of v0.2.0

- Owner reviews v0.2.0 screenshots, QA report and limitations, then approves (or rejects) pushing `feature/v0.2-location-first`, merging to `main`, tagging `v0.2.0` and deploying via manual `workflow_dispatch`.
- Post-deploy live smoke of v0.2.0: onboarding, real Overpass/Nominatim, Google Maps links on physical mobile and desktop, offline deep routes, PWA update.
- Improve dish coverage where gaps remain, especially Sabah/Sarawak and Putrajaya-primary dishes, with verified references.
- Replace more fallback illustrations with appropriately licensed Wikimedia Commons photos where suitable images exist.
- Expand keyboard/screen-reader manual testing notes and cross-browser checks (Firefox, Safari/iOS).
- Add a lightweight contribution guide for reviewing photo licences and source links.
- Lighthouse on seeded returning-user home and `/berdekatan`; physical Android/iOS checks; evaluate a free/keyless official halal-certification source (if one exists) to move beyond `reported_halal`.
- Google Places stays disabled unless the owner explicitly changes the RM0 rule and approves paid billing.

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
