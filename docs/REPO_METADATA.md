# Repository metadata checklist

Use this when the owner is ready to create the public GitHub repository. Nothing here has been pushed or configured on GitHub yet.

## Basic details

| Field | Suggested value |
| --- | --- |
| Owner | `danexlab` (Danish Asyraf / DanexLab) |
| Repository name | `danexlab-makanapamy` |
| Description | `MakanApaMY — free, bilingual, rule-based Malaysian food discovery PWA. Solving Malaysia's most unnecessary national crisis. RM0, static, no accounts, no runtime AI.` |
| Website | Leave empty until a verified deployment exists; then use only the verified Pages URL |
| Default branch | `main` |
| Visibility | Public, **only after owner approval** |
| Licence | MIT (`LICENSE`) |
| Topics | `malaysia`, `malaysian-food`, `food`, `pwa`, `react`, `typescript`, `vite`, `tailwindcss`, `open-source`, `danexlab`, `makanapamy`, `offline-first`, `leaflet`, `bilingual` |
| Social preview | Upload [`docs/social-preview.png`](social-preview.png) (1280×640) under **Settings → General → Social preview** |
| Features | Issues on, Discussions optional, Sponsors off, Wikis off unless maintained, Projects optional |

## About / README first lines

> MakanApaMY — a free, static, bilingual (BM/EN) Malaysian food discovery and recommendation PWA by DanexLab. 166 dishes, deterministic rules, licensed Wikimedia Commons photos, installable offline. Created and maintained by Danish Asyraf. No accounts, no analytics, no runtime AI, RM0.

## Community profile

- [x] README with description, screenshots, usage and credits
- [x] MIT licence
- [x] Code of conduct (`CODE_OF_CONDUCT.md`)
- [x] Contributing guide (`CONTRIBUTING.md`)
- [x] Security policy (`SECURITY.md`)
- [ ] Issue templates (files ready under `.github/ISSUE_TEMPLATE/`, enable once pushed)
- [ ] Pull request template (`.github/pull_request_template.md`, ready)
- [ ] Repository topics and description configured on GitHub
- [ ] Social preview uploaded
- [ ] Private vulnerability reporting enabled under **Settings → Code security**
- [ ] Branch protection / required checks for `CI` on `main` (recommended)

## Labels

Suggested labels are defined in [`.github/labels.yml`](../.github/labels.yml). Create them manually or with a label-sync action once the repository exists; no external action is run here.

## Workflows

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| `.github/workflows/ci.yml` | `push` to `main`, pull requests | Typecheck, lint, unit/integration tests, build, audits and Playwright E2E against the subpath build |
| `.github/workflows/pages.yml` | `workflow_dispatch` only | Owner-gated GitHub Pages deployment from `dist/` after `npm run verify` |

Pages must be configured with **Source: GitHub Actions** before running the deploy workflow. The app uses relative asset paths and hash routing, so project Pages subpaths work without configuration changes.

## Release steps (owner only)

1. Review `docs/QA_REPORT.md`, `docs/RELEASE_CHECKLIST.md` and `docs/social-preview.png`.
2. Create an empty public repository `danexlab-makanapamy` under the `danexlab` account or organisation.
3. Add the remote only after approval, push `main` and tags (`git push -u origin main`, `git push origin --tags`).
4. Wait for `ci.yml` to pass on GitHub.
5. Set **Settings → Pages → Source** to **GitHub Actions**, run **Deploy to GitHub Pages** manually, and verify the deployed URL, PWA install, offline reload and credits.
6. Only after verification, add the Pages URL to the repository Website field and README.

## Publication guardrails

- `scripts/audit-repo.mjs` fails if any git remote exists or if remote-tracking branches appear, preventing accidental publication from a local release candidate.
- No live demo URL is claimed in the README before a verified deployment.
- No invented stars, downloads, user numbers or testimonials.
- No personal email addresses; use GitHub issues/advisories for contact.
- Brand usage terms remain in `BRANDING.md`.
