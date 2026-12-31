# Product Requirements — MakanApaMY

## 1. Vision

A zero-cost, zero-signup, delightfully opinionated Malaysian food decision engine. It should feel like a friend from DanexLab made a food poster you can poke, not like a corporate dashboard.

## 2. Personas

| Persona | Need | Product answer |
| --- | --- | --- |
| Aina, 21, Universiti student in Shah Alam, RM10 in wallet | Cheap, filling, nearby-ish, fast decision | Mode Pokai + Mode Student + budget slider + one-click recommendation |
| Hafiz, 27, junior exec in KL, just got paid | Treat-worthy but not absurd; something to share | Mode Baru Gaji + share card + discovery catalogue |
| Mei Ling, 24, Penang, picky eater | Dietary transparency, vegetarian-friendly options, no pork | Dietary filters + ingredient chips + explicit “not certification” note |
| Farid, 30, Kuching, raining cats and dogs | Hot, comforting, nearby | Weather recommendation + Mode Hujan + map |
| Danish, 19, international student | English UI | Instant MS/EN switch, persisted |

## 3. Functional requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-01 | Landing page with DanexLab + MakanApaMY identity, tagline, hero random recommendation CTA | Must |
| FR-02 | One-click random recommendation with animated food roulette (skippable/reduced-motion aware) | Must |
| FR-03 | Filters: budget (max MYR), meal time, state, mood, category, dietary needs, weather | Must |
| FR-04 | Six named modes: Pokai, Student, Baru Gaji, Hujan, Diet Esok, and a weather-smart mode that uses live/fallback weather when permitted | Must |
| FR-05 | Weather-based recommendation via Open-Meteo (optional location; city fallback; manual weather override on failure) | Must |
| FR-06 | Discovery catalogue of ≥100 dishes with search, state/category/meal/dietary filters, sort, pagination/“load more”, detail drawer/modal with attribution | Must |
| FR-07 | Nearby food map: explicit geolocation permission, Leaflet + OSM, Overpass nearby eateries, list + map, radius, loading/empty/error/offline states | Must |
| FR-08 | Favourites saved locally, dedicated page, quick toggle everywhere | Must |
| FR-09 | Food Passport checklist by state, progress, stamping, shareable progress summary | Must |
| FR-10 | Shareable recommendation card (canvas/PNG download + Web Share when available + copy text) | Must |
| FR-11 | Bahasa Melayu Malaysia default + English switch, full UI/copy/localised dish descriptions | Must |
| FR-12 | Light/dark theme with system default and persistence | Must |
| FR-13 | Installable PWA, offline app shell + catalogue + favourites, update-safe service worker | Must |
| FR-14 | Privacy & credits page, price-estimate and non-certification disclaimers, data sources | Should |
| FR-15 | Deterministic recommendation engine with reasons and transparent scoring | Must |
| FR-16 | Error boundary and graceful network failure states | Must |

## 4. Non-functional requirements

- **Performance:** initial JS reasonable, food images lazy-loaded WebP, fonts self-hosted WOFF2 with `font-display: swap`, Lighthouse ≥90 where practical (report actual).
- **Accessibility:** WCAG 2.2 AA intent; skip link, landmarks, keyboard dialogs, focus trap/restore, visible focus, `prefers-reduced-motion`, 4.5:1 body text contrast, 44px touch targets.
- **Privacy:** no analytics, no cookies, no external fonts/CDNs, no location sent anywhere except chosen weather/Overpass endpoints.
- **Resilience:** all remote calls have timeout + cache + fallback; app fully usable offline with local data.
- **Static hosting:** works at domain root and repo subpath, no server runtime, no secrets.
- **Budget:** RM0; dependencies must be open source and free.
- **Maintainability:** TypeScript strict, lint clean, tests, scripts, docs.

## 5. Out of scope

User accounts, server database, real-time ordering/delivery, verified halal certification database, nutrition calculation, user-generated content, analytics, paid APIs, public deployment (requires owner approval).
