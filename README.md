# chrome-store-cli

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![CI](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/chrome-store-cli.svg)](https://www.npmjs.com/package/chrome-store-cli)
[![license](https://img.shields.io/npm/l/chrome-store-cli.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/chrome-store-cli.svg)](./package.json)

<p align="center">
  <img src="./docs/assets/hero-en.svg" alt="chrome-store-cli hero" width="100%" />
</p>

> Unofficial CLI for **Chrome Web Store**, **Firefox Add-ons**, and **Microsoft Edge Add-ons**.

**Short command:** `cws` · **Version:** 1.3.0

> **Disclaimer:** This is an unofficial tool and is not affiliated with, endorsed by, or sponsored by Google, Mozilla, or Microsoft.

<p align="center">
  <img src="./docs/assets/features.svg" alt="Feature overview" width="100%" />
</p>

---

## Install

```bash
npm install -g chrome-store-cli
# or
npx chrome-store-cli --help
```

Requires **Node.js 18+**. Binaries: `cws`, `chrome-store-cli`.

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
  <img src="./docs/assets/workflow.svg" alt="Typical workflow" width="100%" />
</p>

Multi-store:

```bash
cws firefox upload --dry-run
cws edge publish --dry-run
cws multi publish --stores chrome,firefox,edge --dry-run
```

<p align="center">
  <img src="./docs/assets/multi-store.svg" alt="Multi-store publish" width="100%" />
</p>

## Commands (highlights)

| Area | Commands |
|------|----------|
| Core | `init`, `doctor`, `checklist`, `prepare`, `pack`, `upload`, `publish`, `config` |
| DX | `preflight`, `auth`, `release`, `scan`, `status --watch`, `tutorial` |
| Materials | `materials check/generate/translate/locales/sync` |
| Multi-store | `firefox *`, `edge *`, `multi publish`, `adapt` |
| Help | `reject-help`, `whatsnew`, `review-notes`, `report` |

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
  <img src="./docs/assets/listing-i18n.svg" alt="Multi-locale listing layout" width="100%" />
</p>

## Configuration

Secrets belong in **environment variables** or `.env` (gitignored). Prefer empty
secret fields in `cws.config.json`.

See [docs/credentials.md](./docs/credentials.md) and [`.env.example`](./.env.example).

```bash
cws pack --env dev --extension main
cws action-init   # GitHub Action template
```

## For AI agents (Cursor Skill)

```bash
npm run skill:install
```

Installs to `~/.cursor/skills/chrome-store-cli` (and Agents / Claude symlinks).
In any extension repo, ask the agent to follow the chrome-store-cli skill when
publishing.

## Development

```bash
npm install
npm run build
npm test
npm run selftest
```

## Docs

- [Credentials](./docs/credentials.md)
- [Roadmap](./docs/roadmap.md)
- [Assets](./docs/assets/README.md)
- [Contributing](./CONTRIBUTING.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)

## License

[MIT](./LICENSE)
