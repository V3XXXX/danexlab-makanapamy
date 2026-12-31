---
name: danex-release-audit
description: Audit the MakanApaMY repository before any public release — scans for credentials, private data, machine-specific paths, sensitive logs, local agent secrets, missing licence/attribution files, and verifies build/test evidence. Use before tagging a release candidate or publishing.
---

# Danex Release Audit

Run these checks from the repository root before any public release. Do not publish, push, or create a remote without explicit owner approval.

1. **Credential & private-data scan** — `npm run audit:repo` (wraps the checks below and fails on findings).
   - Scan tracked + untracked (excluding `.git`, `node_modules`, `dist`, `coverage`, `playwright-report`, `test-results`) for API keys/tokens (`sk-`, `ghp_`, `github_pat_`, AWS keys, private key blocks, `Authorization: Bearer`), `.env` files, passwords, and personal email addresses other than the maintainer's public credit.
   - Scan for machine-specific absolute paths (`C:\Users\`, `/Users/`, `/home/<name>/`) in source, docs, tests, and workflows. Scripts must use relative paths or `os.tmpdir()`/`path.resolve`.
   - Confirm `docs/CREDITS.md` lists every non-fallback image and its licence/author/source.
   - Confirm `.gitignore` excludes `.env*`, `node_modules`, `dist`, coverage, Playwright output, editor/OS junk.
2. **Local agent configuration** — inspect `.opencode/`. Project agents/skills/config must contain only role prompts and non-secret settings. No tokens, provider keys, MCP credentials, or global config copies. Anything sensitive belongs outside the repo and is never committed.
3. **Git hygiene** — `git status`, `git log --oneline`, no large binaries outside approved images/fonts, no remote configured, no pushed branch.
4. **Evidence** — README/test claims must match `docs/QA_REPORT.md` and real command output. No invented stars, contributors, download counts, user counts, or test results.
5. **Community files** — LICENSE, README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, issue templates, PR template, roadmap, branding terms, AI disclosure, social preview, `.github/labels.yml` or documented label set, repository description/topics notes.
6. **Owner approval gate** — publishing to GitHub or deploying Pages requires a fresh, explicit owner approval. Until then, report the release candidate as local only.
