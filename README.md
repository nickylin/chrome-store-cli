# chrome-store-cli

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![CI](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml)
[![version](https://img.shields.io/badge/version-1.3.0-blue.svg)](./package.json)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](./package.json)

<p align="center">
  <img src="./docs/assets/hero-en.png" alt="chrome-store-cli hero" width="100%" />
</p>

> Unofficial CLI for **Chrome Web Store**, **Firefox Add-ons**, and **Microsoft Edge Add-ons**.

**Short command:** `cws` · **Version:** 1.3.0

> **Disclaimer:** This is an unofficial tool and is not affiliated with, endorsed by, or sponsored by Google, Mozilla, or Microsoft.

<p align="center">
  <img src="./docs/assets/features.png" alt="Feature overview" width="100%" />
</p>

---

## Install

Requires **Node.js 18+**. Binaries after install: `cws`, `chrome-store-cli`.

```bash
# Recommended — no global install
npx chrome-store-cli --help
npx chrome-store-cli init

# Project / global install
npm install -D chrome-store-cli
npm install -g chrome-store-cli
cws --help
```

> Until the package is on npm, use the GitHub install temporarily:
>
> ```bash
> npm install -g github:nickylin/chrome-store-cli
> # or
> npx github:nickylin/chrome-store-cli --help
> ```

## Quick start

```bash
cws init
cws auth chrome                 # writes .env (gitignored — never commit secrets)
cws materials generate          # icons / screenshots / promo / listing stubs
cws materials translate --locales zh_CN
cws materials sync --scaffold --write
cws materials check
cws preflight
cws release --env dev           # testers first
cws status
```

<p align="center">
  <img src="./docs/assets/workflow.png" alt="Typical workflow" width="100%" />
</p>

Multi-store:

```bash
cws firefox upload --dry-run
cws edge publish --dry-run
cws multi publish --stores chrome,firefox,edge --dry-run
```

<p align="center">
  <img src="./docs/assets/multi-store.png" alt="Multi-store publish" width="100%" />
</p>

## Commands (highlights)

| Area | Commands |
|------|----------|
| Core | `init`, `doctor`, `checklist`, `prepare`, `pack`, `upload`, `publish`, `config` |
| DX | `preflight`, `auth`, `release`, `scan`, `status --watch`, `tutorial` |
| Materials | `materials check/generate/translate/locales/sync` |
| Multi-store | `firefox *`, `edge *`, `multi publish`, `adapt` |
| Help | `reject-help`, `whatsnew`, `review-notes`, `report`, `skill install` |

Most commands accept `--env <name>` and `--extension <name>`.

### Multi-locale listing (official CWS model)

Package `_locales/<code>` so the dashboard language dropdown appears; keep
**per-locale** detailed description, screenshots, and optional promo video under
`store/listing/<locale>/`. Small promo tile / marquee stay **global only**.

```bash
cws materials generate --listing --locales en,zh_CN --force
cws materials translate --locales zh_CN,ja --force
cws materials sync --scaffold --write
cws materials locales
cws materials check
```

<p align="center">
  <img src="./docs/assets/listing-i18n.png" alt="Multi-locale listing layout" width="100%" />
</p>

## Configuration

Secrets belong in **environment variables** or `.env` (gitignored). Prefer empty
secret fields in `cws.config.json`.

See [docs/credentials.md](./docs/credentials.md) and [`.env.example`](./.env.example).

```bash
cws pack --env dev --extension main
cws action-init   # GitHub Action template
```

## For AI agents (main entry)

This repo ships an [Agent Skill](./skills/chrome-store-cli/SKILL.md) so Cursor /
Claude / Codex can run the same publish workflow in **any** extension project.

### Install the skill

```bash
# A) skills.sh CLI (recommended for discovery + telemetry → skills.sh ranking)
npx skills add nickylin/chrome-store-cli -g -y

# B) After npm / GitHub install of the CLI
cws skill install

# C) From a clone of this repo
npm run skill:install
```

Installs to `~/.cursor/skills/chrome-store-cli` (and `~/.agents/skills` when present).

Then in any extension repo say: “按 chrome-store-cli skill 发版” / “use chrome-store-cli skill”.

[![skills.sh](https://skills.sh/b/nickylin/chrome-store-cli)](https://skills.sh/nickylin/chrome-store-cli)

### Why not a separate skill repo?

Keep skill + CLI **in one repo** so versions stay aligned. skills.sh indexes public
GitHub skills via `npx skills add` telemetry (no separate upload form). See
[docs/npm-publish.md](./docs/npm-publish.md) for npm release steps.

## Development

```bash
npm install
npm run build
npm test
npm run selftest
```

## Docs

- [Credentials](./docs/credentials.md)
- [npm publish](./docs/npm-publish.md)
- [Roadmap](./docs/roadmap.md)
- [Assets](./docs/assets/README.md)
- [Contributing](./CONTRIBUTING.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)

## License

[MIT](./LICENSE)
