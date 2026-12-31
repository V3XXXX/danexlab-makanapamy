# Third-party notices / Notis pihak ketiga

MakanApaMY is original code by Danish Asyraf (DanexLab), released under the MIT License (see `LICENSE`). It also uses or links to the following third-party assets, services and software. Nothing here changes the licence of those works.

## Services and data used at runtime

| Service / data | Used for | Terms / attribution |
| --- | --- | --- |
| [Open-Meteo](https://open-meteo.com/) | Current weather by rounded coordinates or preset city | Free, keyless API. Weather data from Open-Meteo is licensed CC BY 4.0; attribution is shown in the weather widget and About page. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Map tiles and base map | Map data © OpenStreetMap contributors, available under the Open Database License (ODbL). Tiles are served by the OpenStreetMap Foundation tile servers with in-map attribution. |
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) (public instances) | Nearby food places (restaurants, cafés, stalls) | Derived from OpenStreetMap data, ODbL. Requests are bounded by radius and cached for 10 minutes. |
| [Wikimedia Commons](https://commons.wikimedia.org/) | Food photography | CC0, public domain, CC BY or CC BY-SA only. Every photo keeps its author, licence and source page. See `docs/CREDITS.md` and the in-app credits. |

No API keys, accounts or paid plans are used. Geolocation is requested only after a button press and coordinates are rounded to two decimal places before being sent to Open-Meteo or Overpass.

## Fonts (self-hosted)

All three font families are self-hosted from files under `src/assets/fonts/` and are licensed under the [SIL Open Font License 1.1](https://openfontlicense.org/). The full licence texts ship in `public/fonts/licenses/`.

| Font | Copyright / source | Licence |
| --- | --- | --- |
| Space Grotesk | Florian Karsten, https://github.com/floriankarsten/space-grotesk | SIL OFL 1.1 |
| Plus Jakarta Sans | Tokotype, https://github.com/tokotype/PlusJakartaSans | SIL OFL 1.1 |
| IBM Plex Mono | IBM Corp., https://github.com/IBM/plex | SIL OFL 1.1 |

## Open-source software

The app is built with open-source packages installed from npm. The complete inventory of installed packages and their licences is generated in [`docs/LICENCE_INVENTORY.md`](docs/LICENCE_INVENTORY.md).

Main runtime dependencies bundled into the web app:

| Package | Licence |
| --- | --- |
| React, React DOM | MIT |
| React Router | MIT |
| Motion for React | MIT |
| Lucide React | ISC |
| Leaflet | BSD-2-Clause |

Main build and test tooling: Vite (MIT), Tailwind CSS (MIT), TypeScript (Apache-2.0), ESLint (MIT), Vitest (MIT), Testing Library (MIT), Playwright (Apache-2.0), Workbox (MIT), Sharp (Apache-2.0), Lighthouse (Apache-2.0), vite-plugin-pwa (MIT).

### LGPL note for Sharp

The Sharp image optimiser used by the asset scripts depends on platform binaries (for example `@img/sharp-win32-x64`, `@img/sharp-libvips-*`) licensed under **LGPL-3.0-or-later** (some packages declared as `Apache-2.0 AND LGPL-3.0-or-later`). Sharp and its binaries are development-only tools for preparing WebP images; they are **not** bundled into the production web build or service worker. If you redistribute the development environment, keep the LGPL notices that come with those packages.

## Brand identity

The DanexLab name, MakanApaMY name, bowl logo, wordmarks, poster artwork and taglines are brand identity of Danish Asyraf (DanexLab). They are not licensed under MIT for confusing or endorsement-implying reuse. See `BRANDING.md`.

## What is not third-party

The dish descriptions, scoring rules, UI copy, original fallback bowl illustration (`public/food/fallback.svg`), share-card artwork and icons generated for this project are original work, released under the MIT License unless noted otherwise.

---

MakanApaMY ialah projek asal Danish Asyraf (DanexLab) di bawah Lesen MIT. Data cuaca daripada Open-Meteo (CC BY 4.0), data peta dan tempat daripada OpenStreetMap contributors (ODbL), geokod songsang oleh Nominatim (data OpenStreetMap, ODbL), pautan carian/arah menggunakan skema URL rasmi Google Maps (tiada API key, tiada panggilan Google Places), foto daripada Wikimedia Commons mengikut lesen masing-masing, dan fon di bawah SIL OFL 1.1. Senarai penuh lesen berada dalam fail ini dan `docs/LICENCE_INVENTORY.md`.
