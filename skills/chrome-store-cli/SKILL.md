---
name: chrome-store-cli
description: >-
  Publishes and maintains browser extensions with the unofficial chrome-store-cli
  (`cws`) across Chrome Web Store, Firefox Add-ons, and Microsoft Edge Add-ons.
  Use in ANY extension project when the user mentions Chrome extension publishing,
  Web Store upload/publish, CWS credentials, listing materials (icons, screenshots,
  privacy copy, translations), checklist, preflight, Firefox/Edge add-on release,
  store rejection help, or `cws` commands.
---

# chrome-store-cli (`cws`) — Cross-project Agent Skill

Unofficial CLI. Not affiliated with Google, Mozilla, or Microsoft.

This skill is meant for **any browser-extension repository**, not only the
`chrome-store-cli` source repo.

## When to use

Apply when the task involves:

- Shipping / updating a Chrome, Firefox, or Edge extension
- Store listing materials (icons, screenshots, promo, copy, translations)
- Packing, uploading, publishing, or diagnosing store rejections
- Setting up CI for extension release

Prefer `cws` over ad-hoc `zip` + manual dashboard steps.

## Resolve the binary (cross-project)

Try in this order:

```bash
# 1) Already on PATH
command -v cws >/dev/null && cws --version

# 2) Local project dependency
npx --no-install cws --version 2>/dev/null || npx chrome-store-cli --version

# 3) One-off / ensure available
npx chrome-store-cli@latest --version

# 4) Only when developing the chrome-store-cli repo itself
# npm run build && node dist/bin/cws.js --version
```

In commands below, `cws` means whichever resolver works in the current project.
If missing, install:

```bash
npm install -D chrome-store-cli
# or
npm install -g chrome-store-cli
```

## Safety rules (must follow)

1. **Never commit secrets** (`clientSecret`, `refreshToken`, AMO/Edge keys). Use `cws auth` → `.env` (gitignored).
2. **Do not invent store policy compliance.** Run `cws scan`, `cws materials check`, `cws reject-help`, `cws policies list`. Official hub: https://developer.chrome.com/docs/webstore/program-policies/policies
3. **Default to `--dry-run`** for Firefox/Edge/multi until the user confirms real publish.
4. Confirm publish target: `dev` → `TRUSTED_TESTERS`; `prod` → `DEFAULT_PUBLISH`.
5. Do not paste raw tokens from logs into chat or commits.

## Golden workflows

### A) First-time setup (in the extension project)

```bash
cws init
cws auth chrome
cws materials generate
# optional brand icon:
# cws materials generate --icons --from ./brand.png --force
# Multi-locale store listing (official CWS: per-language copy + screenshots):
cws materials translate --locales zh_CN,ja
cws materials sync --scaffold --write   # align with extension _locales/*
cws materials locales
cws materials check
```

Ensure `sourceDir` points at the built extension folder that contains `manifest.json`.
Pack `_locales/<code>/messages.json` so the dashboard language dropdown appears.

### B) Pre-publish gate (always)

```bash
cws scan
cws materials check
cws permissions --diff
cws dashboard-fill
cws preflight
cws report --format html --out ./store/checklist-report.html
```

### C) Release

```bash
cws whatsnew
cws dashboard-fill
cws review-notes
cws release --env dev --bump patch
cws status
# cws status --watch
```

### D) Multi-store

```bash
cws adapt firefox --gecko-id "{your@id}"
cws firefox upload --dry-run
cws edge upload --dry-run
cws multi publish --stores chrome,firefox,edge --dry-run
```

### E) Monorepo

```bash
cws init --monorepo
cws list
cws all pack
cws pack --extension main --env prod
```

### F) CI

```bash
cws action-init
```

## Command map

| Goal | Command |
|------|---------|
| Config / doctor | `init`, `config`, `doctor`, `auth` |
| Listing materials | `materials check/generate/translate/locales/sync`, `prepare`, `permissions`, `whatsnew`, `dashboard-fill`, `review-notes` |
| Quality gates | `scan`, `checklist`, `preflight`, `report`, `materials check` |
| Package | `pack`, `adapt`, `all pack` |
| Chrome ship | `upload`, `publish`, `release`, `status` |
| Other stores | `firefox *`, `edge *`, `multi publish` |
| Help | `reject-help`, `policies list`, `tutorial`, `list` |
| Agent skill | `skill install` |

## Config & env

- File: `cws.config.json` (prefer empty secrets)
- Chrome env: `CWS_EXTENSION_ID`, `CWS_PUBLISHER_ID`, `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`
- Firefox: `CWS_FIREFOX_ADDON_ID`, `CWS_FIREFOX_API_KEY`, `CWS_FIREFOX_API_SECRET`
- Edge: `CWS_EDGE_PRODUCT_ID`, `CWS_EDGE_CLIENT_ID`, `CWS_EDGE_CLIENT_SECRET`, `CWS_EDGE_TENANT_ID`
- Common flags: `--env`, `--extension`
- Materials:
  - Global screenshots: `screenshotsDir` (1280×800 or 640×400) — CWS fallback
  - Per-locale listing: `store/listing/<locale>/{meta.json,description.md,screenshots/}` via `config.listing`
  - Promo tile `store/promo/small-tile-440x280.png` is **global only** (not localizable)
  - Icon: `manifest.icons["128"]`
  - Sync: `cws materials sync --scaffold --write` against `_locales`

## Agent checklist for “publish this extension”

1. Detect / install `cws` in the **current project**.
2. Confirm build output (`sourceDir` + `manifest.json`).
3. `cws materials check` + `cws preflight`.
4. Credentials via env / `cws auth` only.
5. Prefer `cws release --env dev` first; ask before prod publish.
6. Summarize next steps; on failure use `cws status` / `cws reject-help` / `cws policies list`.

## Official Chrome Web Store policies

- Hub: https://developer.chrome.com/docs/webstore/program-policies/policies
- CLI map: `cws policies list` (or `cws policies --hub` for URL only)
- Human checklist: `docs/cws-review-checklist.md` in the extension or CLI repo

## Anti-patterns

- Manual zip that includes `node_modules` / `.env`
- Broad host permissions without updating justifications
- Skipping `materials check` / icon-screenshot size validation
- Opaque icon backgrounds (use transparent RGBA PNG — see `docs/cws-review-checklist.md`)
- Committing live secrets in `cws.config.json`
- Real Firefox/Edge upload without user confirmation

## Extension icons (subagent)

For generating on-spec toolbar / store icons (16/32/48/128 transparent RGBA PNG), delegate to the
`extension-icon` subagent (`.cursor/agents/extension-icon.md` or user
`~/.cursor/agents/extension-icon.md`). Then validate with `cws materials check`
or `cws materials generate --icons --from ./brand.png`.

## Maintainer note (this CLI’s own npm release)

If the task is to **publish chrome-store-cli itself to npm** (not an extension), use
`.cursor/skills/chrome-store-cli-release/SKILL.md` and `docs/npm-publish.md`.
Fast path: bump version → tag `vX.Y.Z` → push; CI publishes via `NPM_TOKEN`.
