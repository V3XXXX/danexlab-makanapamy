# Contributing to MakanApaMY

Terima kasih! MakanApaMY is a small, static, RM0 project by DanexLab. Contributions that make the catalogue more accurate, the app more accessible, or the code simpler are welcome.

By participating you agree to follow the [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Security issues should follow [`SECURITY.md`](SECURITY.md) instead of public issues.

## Good first contributions

- **Data corrections** — a wrong state association, ingredient, spelling, price estimate or reference URL for a dish.
- **Missing dishes** — new Malaysian dishes with a Malay and English name/description and reliable references.
- **Translations** — clearer Bahasa Melayu Malaysia or English copy, keeping both languages in sync.
- **Photos** — replacements with a clearly accepted Wikimedia Commons licence.
- **Code** — accessibility, performance, tests, offline behaviour, map fallbacks, documentation.
- **Bug reports** — device, browser, steps and what you expected, using the issue template.

## Ground rules for data and photos

These are non-negotiable for this project:

1. **Prices are estimates.** Record a plausible MYR range and label it as an estimate. Do not present a price as verified unless you can cite a stable source; even then, keep the estimate wording.
2. **No invented claims.** Do not add halal certification, nutrition facts, health claims, ratings, awards, founding dates or origins you cannot verify. Dietary tags describe typical ingredients/preparation only and are not certification or medical advice.
3. **Every dish needs a reference.** Use a real English or Bahasa Melayu Wikipedia article, or a Wikimedia Commons file/category page. All URLs must use `https://`. Run `npm run fetch:sources -- --offline` and, when online, `npm run fetch:sources` to verify reachability.
4. **Photos only from Wikimedia Commons** under CC0, public domain, CC BY or CC BY-SA. No stock, scraped, AI-generated or "fair use" images. Keep the author, licence, licence URL and source page in `scripts/data/credits.json`; add the optimised 960×720 WebP under `public/food/`. If in doubt, use the neutral fallback illustration.
5. **Both languages.** Add `nameMs`, `nameEn`, `descMs` and `descEn`. Keep the tone playful but respectful; no racial, religious or gendered stereotypes.
6. **Community labels** describe culinary communities, not ownership of a dish. Be careful and neutral.

Catalogue data is authored in the fragments under `scripts/catalogue/` and compiled with `node scripts/build-catalogue.mjs`. Do not hand-edit `src/data/foods.json` alone; update the fragment and rebuild so the two stay in sync. If you add a new photo, regenerate credits with `node scripts/gen-credits.mjs` and run the audits.

## Development setup

Requirements: Node.js ≥ 22.12, npm, git. Google Chrome is recommended for Playwright tests and screenshots; set `PLAYWRIGHT_CHROME_PATH` if Chrome is not found automatically.

```bash
npm ci
npm run dev
```

## Checks before opening a pull request

Run the relevant checks and paste the real output summary in the PR:

```bash
npm run typecheck
npm run lint
npm run test
npm run fetch:sources -- --offline   # schema checks; add live check when online
npm run build
npm run audit:data
npm run audit:images
npm run audit:licences
npm run audit:repo
npm run test:e2e                     # starts the subpath server and builds first
```

`npm run verify` chains typecheck, lint, unit/integration tests, build and the data/image/licence/repo audits.

If you changed visuals, regenerate screenshots with `npm run screenshots` and include them. If you changed the service worker, cache, routing or manifest, make sure `tests/e2e/offline-pwa.spec.ts` still passes and verify the subpath behaviour with `npm run preview:subpath`.

## Coding conventions

- TypeScript strict; no `any`. Keep functions small and pure where practical.
- Recommendations stay deterministic and testable; inject randomness or a seed instead of reading `Math.random()` inside the engine.
- Every network feature needs a timeout, a cache and a graceful fallback. Never block the whole app on a remote call.
- All user-visible strings must exist in both `ms` and `en` in `src/lib/i18n.ts`; the i18n parity test enforces key parity.
- Use semantic HTML, labelled controls, visible focus and keyboard-operable dialogs. New interactive overlays must respect the modal stack and reduced motion.
- No new runtime dependencies without a clear reason; check licence compatibility (MIT-compatible) and bundle impact. No paid services, API keys, analytics, trackers or remote fonts/CDNs.
- No secrets, `.env` files, tokens or personal contact details in the repository.
- Keep brand assets (`public/brand/`, `BRANDING.md`) intact when contributing upstream.

## Commit and pull request style

- Make focused commits that explain the "why"; one logical change per commit is ideal.
- Update tests and docs in the same PR as behaviour changes.
- PRs should describe what changed, how it was verified (real commands), screenshots for visual changes, and any limitations.
- **Do not push to remote or deploy** without maintainer approval; only the maintainer publishes and deploys.

## Review

The maintainer (Danish Asyraf) or a delegated reviewer checks correctness, honesty, attribution, accessibility and tests before merging. Reviews aim to be kind, specific and evidence-based. Incomplete PRs or claims without evidence may be asked to provide sources or test output.

## Licence

By contributing code, you agree it is released under the project's MIT License. By contributing data or text, you agree it is shared under the same project licence unless a different compatible licence is explicitly noted. Third-party photos remain under their own Commons licences. Do not contribute material you do not have the right to share.
