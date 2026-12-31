# Research & Technical Decisions — MakanApaMY

Research date: **31 December 2026** (Malaysia time). Every integration below was checked against current official documentation and/or the live endpoint before implementation. Limits change; maintainers should re-check before scaling or commercialising.

## 1. Constraints recaps

- Budget **RM0**, no credit card, no mandatory accounts, no private keys.
- Static deploy to GitHub Pages under a repo subpath.
- Malaysian audience; Bahasa Melayu Malaysia default, English secondary.
- No precise-location sharing with analytics; no analytics at all.

## 2. Open-Meteo (weather)

Sources: <https://open-meteo.com/en/terms>, <https://open-meteo.com/en/docs>, licence page <https://open-meteo.com/en/licence>.

- **No API key / no registration** for the free endpoint. CORS-enabled for browser calls.
- Free tier is **non-commercial only**: fewer than 10,000 calls/day, 5,000/hour, 600/minute, applied per IP/app. MakanApaMY is free and ad-free, so it fits; heavy shared-IP hosting may still hit limits.
- Data is **CC BY 4.0** — attribution “Weather data by Open-Meteo.com” shown in the weather widget and About page.
- Endpoint used: `https://api.open-meteo.com/v1/forecast` with `current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m`, `timezone=Asia%2FKuala_Lumpur`, rounded lat/lon.
- WMO weather codes are mapped to three local categories: `hujan` (rain/drizzle/thunderstorm), `sejuk` (cool/overcast/cloudy below ~24 °C or humid-cool), `panas` (clear/hot).
- Implementation: 6 s timeout, 20 min LocalStorage cache, in-flight dedupe, no background polling, manual weather override always visible. No API key is embedded.

## 3. Overpass API (nearby eateries)

Sources: <https://wiki.openstreetmap.org/wiki/Overpass_API>, OSM copyright <https://www.openstreetmap.org/copyright>.

- Public Overpass instances are **best-effort and rate-limited**; OSM wiki asks clients to use POST, keep queries small, set timeouts, identify the app, and never auto-poll. Data © OpenStreetMap contributors, **ODbL**; attribution shown.
- No key or account. CORS is enabled by the main endpoint, but availability varies.
- **v0.2 decision (single endpoint, no mirror rotation):** only `https://overpass-api.de/api/interpreter` is used. This follows the owner requirement for a single endpoint and avoids surprising third-party hosts in the CSP/service worker.
- Query shape (bounded POST, around point, 3 km default, 500–10000 m clamp, 60 result cap): `[out:json][timeout:12];` with `nwr["amenity"~"restaurant|fast_food|cafe|food_court|hawker_stall|ice_cream"](around:RADIUS,LAT,LON);` and `nwr["shop"~"bakery|pastry|confectionery|ice_cream"](around:RADIUS,LAT,LON);` then `out center tags 60;`.
- Implementation: 12 s timeout, 10 min cache keyed on 2-dp coordinates + radius, throttle/in-flight dedupe, dedupe by OSM id and normalised name+coarse location, brand and dietary status only from actual OSM tags (`diet:halal=yes` = community-reported `reported_halal`, `diet:halal=no` = `non_halal`, otherwise `unknown`), string sanitisation/length caps. Cached data is returned with a stale flag when offline and labelled as stale cache in the UI, never as live. Failure shows a calm error with Google Maps search fallback and manual retry; nearby results are never invented.

## 3b. Nominatim reverse geocoding (v0.2)

- Endpoint: `https://nominatim.openstreetmap.org/reverse` with `format=jsonv2&lat=&lon=&zoom=14&addressdetails=1&accept-language=ms,en`.
- Only called **after an explicit “use current location” click** succeeds; coordinates rounded to 2 decimal places; no autocomplete or search; identifying User-Agent; response cached 30 days (`geocode.reverse`, max 20 entries).
- Public Nominatim usage policy: max 1 request/second, no heavy use, attribution required. The app makes at most one request per explicit GPS fix and falls back to a generic “Lokasi semasa” label if unavailable.

## 3c. Google Maps links and Google Places (v0.2)

- **Official keyless Google Maps URLs** are used for search (`https://www.google.com/maps/search/?api=1&query=...`) and directions (`https://www.google.com/maps/dir/?api=1&destination=lat,lon`). They open Google Maps in a new tab only when the user clicks; the app makes no request to Google itself and needs no API key. Coordinates use 2-dp precision; queries fall back to a `Malaysia` scope when no location is stored.
- **Google Places API is intentionally NOT integrated.** It requires a Google Cloud billing account and API key, conflicting with the RM0 rule. `src/lib/placeProviders.ts` keeps a disabled adapter (`GOOGLE_PLACES_ENABLED = false`); enabling it requires explicit owner approval and a paid budget decision.

## 4. Wikimedia Commons (food photography)

Sources: <https://commons.wikimedia.org/wiki/Commons:Licensing>, <https://commons.wikimedia.org/w/api.php>, <https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Commons_licensing_policy> (policy page fetch was blocked by the network tool; wiki licensing page read instead), <https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia>.

- Commons hosts only free-content media; individual file pages carry author, licence and source. Reuse requires honouring each licence: CC BY / CC BY-SA need attribution (and share-alike for adaptations); CC0/public domain need no permission but we credit anyway.
- API supports CORS with `origin=*`: `action=query`, `generator=search`, `gsrnamespace=6`, `prop=imageinfo`, `iiprop=url|extmetadata`, `iiurlwidth=960`.
- Build-time script `scripts/fetch-images.mjs` searches with a curated query per dish, accepts only bitmap files whose `LicenseShortName` matches an allow-list (CC0, public domain, CC BY, CC BY-SA, GFDL-only excluded unless dual-licensed with an accepted licence; non-commercial/no-derivatives licences are rejected), downloads a 960 px thumbnail, converts to WebP via Sharp, and merges author/licence/source into `foods.json` and `docs/CREDITS.md`.
- If no accepted image is found, the dish uses the original neutral fallback illustration `/food/fallback.svg`. No Google Images, no unlicensed assets.
- A contact sheet is generated for visual review of search-result relevance.

## 5. Leaflet + OpenStreetMap tiles

- Leaflet 1.9.4 — BSD-2-Clause, no API key, ~42 KB gzip JS + ~15 KB CSS. Loaded only on the map route (lazy import) to keep the landing bundle light.
- OSM standard tiles: <https://tile.openstreetmap.org/{z}/{x}/{y}.png>. OSM tile usage policy expects attribution, valid Referer/User-Agent, no heavy scraping; app uses low zoom, user-triggered loads, bounded tile cache, and attribution “© OpenStreetMap contributors”.
- If tiles fail or are blocked, the nearby list, distance and links remain usable.

## 6. Fonts & licensing

- **Space Grotesk** — Florian Karsten, SIL OFL 1.1.
- **Plus Jakarta Sans** — Tokotype, SIL OFL 1.1.
- **IBM Plex Mono** — IBM, SIL OFL 1.1.
- Self-hosted via Fontsource packages, copied to `public/fonts/` as WOFF2 with `@font-face` declarations. No Google Fonts request at runtime. Licence texts included in `public/fonts/licenses/` and `docs/THIRD_PARTY_NOTICES.md`.

## 7. Frontend toolchain (versions checked 2026-12-31)

| Package | Version | Licence | Notes |
| --- | --- | --- | --- |
| react / react-dom | 19.3.1 | MIT | UI runtime |
| vite | 8.4.6 | MIT | Build tool |
| typescript | 7.1.2 | Apache-2.0 | Strict type checking |
| tailwindcss + @tailwindcss/vite | 4.3.5 | MIT | Token-driven styling |
| lucide-react | 1.97.0 | ISC | Icons |
| motion | 15.0.4 | MIT | Roulette/reveal motion |
| react-router-dom | 7.18.8 | MIT | Hash routing |
| leaflet | 1.9.4 | BSD-2-Clause | Map |
| vite-plugin-pwa | 2.0.0 | MIT | injectManifest SW build |
| sharp | 0.35.6 | Apache-2.0 | Build-time image optimisation |
| vitest | 5.1.2 | MIT | Unit/integration tests |
| @playwright/test | 1.66.1 | Apache-2.0 | Browser E2E (system Chrome) |
| eslint | 10.17.0 | MIT | Lint |

## 8. GitHub Pages deployment requirements

Sources: Vite static deploy guide <https://vite.dev/guide/static-deploy.html>, GitHub Pages docs <https://docs.github.com/en/pages>.

- Project sites are served at `https://<owner>.github.io/<repo>/`; assets must resolve under that subpath. Vite `base: './'` plus hash routing makes the build path-agnostic.
- `.nojekyll` prevents Jekyll from ignoring files; required for some asset names.
- Official Actions flow: `actions/configure-pages` → build → `actions/upload-pages-artifact` (path `dist`) → `actions/deploy-pages`; permissions `contents: read`, `pages: write`, `id-token: write`; environment `github-pages`.
- Pages must be enabled by the repository owner (Settings → Pages → Source: GitHub Actions). Creating a public repo, enabling Pages, and triggering deployment require **explicit owner approval** and are not performed by the agent.

## 9. Agent skills & configuration

- Used the locally installed trusted `planning` skill (`~/.agents/skills/planning`) for checkpoint discipline; no third-party skill was installed.
- Project-local agents follow OpenCode V2 Markdown agent format in `.opencode/agents/` (docs: <https://opencode.ai/docs/agents/>). Project config `.opencode/opencode.json` only references `AGENTS.md`; no secrets or provider settings live there.
- Project-local skills live in `.opencode/skills/` and are isolated to this repository.

## 10. Licensing summary

- Original source code: **MIT** (see `LICENSE`), © 2026 Danish Asyraf.
- Food data/descriptions: original compilation for this project; factual dish names and source links remain attributable to their sources.
- Photos: respective Commons licences (see `docs/CREDITS.md` / in-app Kredit).
- Fonts: SIL OFL 1.1. Dependencies: their own licences (see `docs/THIRD_PARTY_NOTICES.md`).
- Branding: DanexLab and MakanApaMY names, wordmarks, icons and visual identity are **not** covered by the MIT licence for confusingly similar reuse; see `docs/BRANDING.md`.
