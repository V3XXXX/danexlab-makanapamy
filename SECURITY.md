# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| `0.1.x` (current release candidate) | Yes — security reports welcome |
| Older / unreleased forks | No — report upstream instead |

MakanApaMY is a static client-side PWA. There is no backend, database, account system or server-side secret to compromise.

## Reporting a vulnerability

Please **do not open a public issue** for a vulnerability that could put users at risk. Use GitHub's **private vulnerability reporting** (repository **Security → Advisories → Report a vulnerability**) once the repository is published, or contact the maintainer through their GitHub profile if private reporting is not enabled. No project-specific email address is published.

Helpful report details:

- affected version or commit, browser/OS
- steps to reproduce and a minimal proof of concept
- impact and the component involved (service worker, CSP, share card, map, dependency, etc.)
- whether the issue is already public or known upstream

You can expect a best-effort acknowledgement and a fix or mitigation plan for confirmed issues. This is a volunteer RM0 project; no paid bounty or fixed service-level agreement is offered. Please give reasonable time to fix before any public disclosure.

## Security design

- **No secrets in the repository.** The release gate (`npm run audit:repo`) scans text files for common credential formats, `.env` files, private emails and machine-specific absolute paths, and fails if internal folders (`docs_dev/`, `dist/`, `node_modules/`) are tracked. For a pre-publication local check, `RELEASE_LOCAL_ONLY=true npm run audit:repo` additionally requires that no git remote exists.
- **No runtime API keys.** Open-Meteo, the single Overpass endpoint (`overpass-api.de`), Nominatim (explicit reverse geocode only) and OpenStreetMap tiles are keyless public services. Google Places is disabled by default (`GOOGLE_PLACES_ENABLED = false`); only official keyless Google Maps URLs are opened by user link clicks.
- **Content Security Policy.** The production build injects a strict CSP meta tag: scripts only from `'self'`; connections only to the app origin, Open-Meteo, `overpass-api.de` and `nominatim.openstreetmap.org`; images from `'self'`, `data:`, `blob:` and OpenStreetMap tiles; no objects, frames or form submissions. The service worker treats these APIs as network-only.
- **Privacy.** No analytics, cookies, fingerprinting, remote fonts or third-party scripts. LocalStorage holds only onboarding/preferences, coarse location, favourites, passport stamps, saved places and bounded API caches. Coordinates are rounded to two decimal places before leaving the browser and only after an explicit user action; raw GPS precision is never stored.
- **Untrusted input.** React escaping is used throughout; no `dangerouslySetInnerHTML` on remote data. Overpass names are sanitised and length-capped. External links use `rel="noopener noreferrer"`.
- **Service worker.** Custom Workbox service worker precaches local assets and applies bounded runtime caching. API calls are not cached in a way that exposes other users' data (there are no users/accounts). Updates are prompted rather than silently forced.
- **Dependencies.** `npm audit --omit=dev` is checked at release. Findings in dev-only tooling are documented with rationale in the QA report.

## Out of scope

- Content accuracy disputes (prices, dietary tags, state associations, translations) — use the data correction issue template.
- Vulnerabilities in third-party public services (Open-Meteo, Overpass instances, OpenStreetMap tile servers, Wikimedia Commons) — report them to the relevant operator.
- Missing HTTP security headers that static GitHub Pages cannot set; the app uses the CSP meta tag and has no server runtime.
- Issues that require a compromised browser, malicious extension or rooted device.
- Self-XSS or social engineering.

## Safe harbour

We will not pursue legal action against good-faith security research that respects user privacy, avoids service disruption, does not exfiltrate data and gives the maintainers reasonable time to respond. Please limit testing to your own local copy or the public static build and do not run high-volume automated requests against Open-Meteo, Overpass or OpenStreetMap.
