# Changelog

All notable changes to this project will be documented in this file.

## [1.3.3] — 2026-08-12

### Added

- `cws dashboard-fill` — print ready-to-paste Chrome Web Store dashboard fields (single purpose, permission justifications, privacy summary, reviewer notes, short description, privacy policy URL)
- `cws review-notes --dashboard` — same output as `dashboard-fill` (optional `--all-locales`)
- `cws policies list` — map policy areas to CLI checks with links to the [official Program Policies hub](https://developer.chrome.com/docs/webstore/program-policies/policies)
- `src/core/policies.ts` — central policy hub URL and reject-help / checklist mapping
- Policy references section in `dashboard-fill`, `review-notes`, and checklist footer

## [1.3.2] — 2026-08-12

### Added

- `cws materials check` — transparent RGBA PNG validation for manifest icons (16/32/48/128)
- `docs/cws-review-checklist.md` — Chrome Web Store review pitfalls (policy-linked)
- `cws reject-help` entries for opaque icons and trademark/listing assets
- Checklist items: transparent icons, trademark/branding, misleading functionality

### Changed

- `cws materials generate --icons` writes `icons/README.md` and reminds to export with alpha

## [1.3.1] — 2026-08-08

### Fixed

- `prepare` no longer runs `tsup` on npm installs (published packages ship `dist/` only), fixing `npx chrome-store-cli` / global bin

## [1.3.0] — 2026-08-08

### Added

- `cws materials check` — unified listing materials validation (icons, screenshots, promo, copy, locales)
- `cws materials generate` — generate icon set (optional `--from` PNG), screenshot/promo placeholders, listing copy
- `cws materials translate` — locale stubs or AI translation (`--ai`)
- PNG decode/resize helpers (no native image deps)

### Changed

- Version bump to 1.3.0
- Skill + README document materials workflow

## [1.2.0] — 2026-08-08

### Added

- `cws scan` — static mock-review heuristics (eval/remote code, broad hosts, package size)
- `cws permissions --diff` — compare against last pack snapshot (`.cws/last-manifest.json`)
- `cws whatsnew` — generate store “What’s new” from CHANGELOG
- `cws review-notes` — reviewer notes draft
- `cws list` / `cws all pack` — monorepo workspace helpers
- `cws adapt firefox|edge` — store-specific package adaptation
- `cws tutorial` — 5-minute local walkthrough (no upload)
- `cws status --watch` — poll until terminal-looking status
- Upload/publish/status retries with exponential backoff
- Local audit log (`~/.cws/audit.log`, disable with `CWS_AUDIT=0`)
- Doctor: detect secrets tracked by git / missing `.env` gitignore
- Richer GitHub Action template (PR preflight + tag publish matrix)

### Changed

- `cws preflight` includes static scan section
- Version bump to 1.2.0

## [1.1.0] — 2026-08-08

### Added

- `cws preflight` — one-shot publish gate (readiness, assets, permissions, checklist, pack dry-run)
- `cws auth` — interactive credential wizard writing `.env` (chrome/firefox/edge)
- `cws release` — build → bump → pack → upload → publish pipeline
- Store asset validation (128px icon dimensions, 1280x800 / 640x400 screenshots)
- Optional `privacyPolicyUrl` reachability check
- Human-readable upload / publish / status summaries with next steps

### Changed

- Checklist screenshots item is now auto-validated via `screenshotsDir`
- `cws pack` fails on invalid icon dimensions
- Version bump to 1.1.0

## [1.0.0] — 2026-08-08

### Added — Phase 2

- `cws status` for Chrome / Firefox / Edge / all
- Stronger upload/publish error diagnostics
- `cws permissions` permission risk analysis + justification copy
- `cws reject-help` searchable rejection knowledge base
- `cws action-init` GitHub Action generator
- `prepare --locales` i18n output + custom `templatesDir`
- Optional `prepare --ai` OpenAI-compatible enhancement
- Multi-env config (`environments`, `--env`, `CWS_ENV`)
- Monorepo profiles (`extensions`, `--extension`, `init --monorepo`)
- Secret-handling guidance (env vars / keychain / sops / age tips)

### Added — Phase 3

- `cws firefox upload|publish` (AMO API v5 + JWT, `--dry-run`)
- `cws edge upload|publish` (Edge Add-ons API, `--dry-run`)
- `cws multi publish` multi-store pipeline
- `cws report` HTML / Markdown / JSON checklist reports
- `cws version` manifest bump + changelog prepend
- Plugin loader (`config.plugins` / `cws-plugins/index.mjs`)
- `npm run selftest` acceptance harness + report output

### Changed

- Version bump to 1.0.0
- Config schema expanded for firefox/edge/ai/plugins/locales

## [0.1.0] — 2026-08-08

### Added

- Initial Phase 1 MVP
