# MakanApaMY v0.2.0 — Public Beta

**DanexLab Experiment 001** · Created and maintained by **Danish Asyraf** · Operating cost **RM0**

MakanApaMY is a free, static, bilingual (Bahasa Melayu + English) Malaysian food decision assistant. Answer one question — *“Nak makan apa hari ini?”* — with a local dish recommendation or real nearby eateries, without an account, API key, server or runtime AI.

**Live app:** <https://v3xxxx.github.io/danexlab-makanapamy/>

## What’s new in v0.2.0

- **Location-first, two modes:** “Nak makan apa?” (dish) and “Nak makan dekat mana?” (real nearby places from OpenStreetMap via a single bounded Overpass query).
- **Dedicated Nearby page (`#/berdekatan`):** search within 1–5 km, filter by kind, dietary preference or open-now status, and reveal results progressively (12 at a time).
- **Honest Halal / Non-Halal / Semua preference:** strict Halal mode only includes dishes with no recorded non-halal ingredients or places explicitly verified halal; community-reported OSM `diet:halal=yes` places are opt-in only. No OSM tag is treated as JAKIM certification.
- **Exact establishment directions:** Google Maps directions links use the unrounded public OpenStreetMap establishment coordinates, while Google Maps search fallbacks and user location remain coarse (2 decimal places).
- **Halal-mode Google Maps disclaimer:** search fallbacks in Halal mode explicitly state they are not official halal certification, alongside a JAKIM portal link.
- **Privacy-preserving geolocation:** GPS is requested only after an explicit tap. Precise coordinates stay in memory for distance display/sorting; only 2-decimal-place coordinates are stored or sent to Open-Meteo, Overpass and Nominatim.
- **203 dishes across 15 cuisines**, bilingual copy, dietary/budget/cuisine filters, favourites, passport, saved places and a catalogue of 203 dishes.
- **Installable offline PWA:** 123 precache entries, self-hosted fonts, subpath-safe build for GitHub Pages, and an in-app update prompt for users upgrading from v0.1.
- **Official keyless Google Maps links only:** no API key, no billing, no Google Places (`GOOGLE_PLACES_ENABLED = false`).

## Verification

- `npm run verify`: typecheck, ESLint (0 warnings), **174 Vitest tests** across 14 files, production build and data/image/licence/repo audits — passed.
- **57 Playwright E2E tests** (desktop + mobile 390×844) against the built subpath, including dietary hard filters, exact Google Maps directions destinations, Halal disclaimers, offline and axe accessibility scans (0 serious/critical) — passed.
- **Lighthouse mobile** (production subpath): fresh onboarding home 100/100/100/100; seeded returning-user home 86/100/100/100 (TBT 570 ms, known limitation); seeded Nearby 90/100/100/100.
- **Bounded live API smoke:** 5/5 passed (Open-Meteo, Nominatim, Overpass, official Maps URL format, dish source reachability).
- **Post-deployment production smoke** and v0.1 → v0.2 service-worker upgrade test are recorded in [`docs/QA_REPORT.md`](https://github.com/V3XXXX/danexlab-makanapamy/blob/main/docs/QA_REPORT.md).

## Known limitations

- **Public Beta:** no verified-halal establishment source exists in the data; OSM `diet:halal=yes` is community-reported and sparse, so strict Halal place searches can legitimately return zero results.
- **Google Places API is disabled** by design (requires billing; conflicts with RM0). Only keyless Google Maps URLs are used.
- **Chrome only:** automated checks ran in Chromium; Firefox, Safari/iOS and physical devices were not tested here.
- **Returning-user TBT:** seeded home Performance is 86 (TBT 570 ms); fresh home is 100.
- **Photo coverage:** 83 of 203 dishes have accepted Wikimedia Commons photos; the rest use the original fallback illustration.
- **Legacy `/peta` page** remains on its v0.1 interaction model and was not redesigned.
- **Social preview** image still needs a manual upload in repository settings.
- **AI-assisted development:** built with AI assistance under human direction; see [`docs/AI_DISCLOSURE.md`](https://github.com/V3XXXX/danexlab-makanapamy/blob/main/docs/AI_DISCLOSURE.md).

## Licence and credits

Code: MIT. Food photos: Wikimedia Commons under CC0/public domain/CC BY/CC BY-SA with attribution in [`docs/CREDITS.md`](https://github.com/V3XXXX/danexlab-makanapamy/blob/main/docs/CREDITS.md). Fonts: self-hosted OFL. Map data © OpenStreetMap contributors (ODbL). Weather by Open-Meteo; geocoding by Nominatim; places by Overpass API.

**Full changelog:** [`CHANGELOG.md`](https://github.com/V3XXXX/danexlab-makanapamy/blob/main/CHANGELOG.md)
