# chrome-store-cli

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![CI](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml)
[![version](https://img.shields.io/badge/version-1.3.0-blue.svg)](./package.json)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](./package.json)

<p align="center">
  <img src="./docs/assets/hero-zh.png" alt="chrome-store-cli 头图" width="100%" />
</p>

> 非官方命令行工具：面向 **Chrome 网上应用店**、**Firefox Add-ons**、**Microsoft Edge 扩展** 的发布与素材工作流。

**短命令：** `cws` · **版本：** 1.3.0

> **声明：** 本项目为非官方工具，与 Google、Mozilla、Microsoft 无隶属、背书或赞助关系。

<p align="center">
  <img src="./docs/assets/features.png" alt="功能概览" width="100%" />
</p>

---

## 安装

需要 **Node.js 18+**。安装后可执行文件：`cws`、`chrome-store-cli`。

```bash
# 推荐 — 无需全局安装
npx chrome-store-cli --help
npx chrome-store-cli init

# 项目 / 全局安装
npm install -D chrome-store-cli
npm install -g chrome-store-cli
cws --help
```

> 在包尚未发布到 npm 前，可临时从 GitHub 安装：
>
> ```bash
> npm install -g github:nickylin/chrome-store-cli
> # 或
> npx github:nickylin/chrome-store-cli --help
> ```

## 快速开始

```bash
cws init
cws auth chrome                 # 写入 .env（已 gitignore，切勿提交密钥）
cws materials generate          # 图标 / 截图 / 宣传图 / Listing 草稿
cws materials translate --locales zh_CN
cws materials sync --scaffold --write
cws materials check
cws preflight
cws release --env dev           # 建议先发测试通道
cws status
```

<p align="center">
  <img src="./docs/assets/workflow.png" alt="典型工作流" width="100%" />
</p>

多商店：

```bash
cws firefox upload --dry-run
cws edge publish --dry-run
cws multi publish --stores chrome,firefox,edge --dry-run
```

<p align="center">
  <img src="./docs/assets/multi-store.png" alt="多商店发布" width="100%" />
</p>

## 命令速览

| 类别 | 命令 |
|------|------|
| 核心 | `init`、`doctor`、`checklist`、`prepare`、`pack`、`upload`、`publish`、`config` |
| 体验 | `preflight`、`auth`、`release`、`scan`、`status --watch`、`tutorial` |
| 素材 | `materials check/generate/translate/locales/sync` |
| 多商店 | `firefox *`、`edge *`、`multi publish`、`adapt` |
| 辅助 | `reject-help`、`whatsnew`、`review-notes`、`report`、`skill install` |

多数命令支持 `--env <name>` 与 `--extension <name>`。

### 多语言 Listing（官方能力对齐）

扩展包内提供 `_locales/<code>`，商店后台才会出现对应语言选项；
按语言维护详细描述、截图与可选宣传视频，放在 `store/listing/<locale>/`。
小宣传图 / Marquee **仅全局**，不可按语言配置。

```bash
cws materials generate --listing --locales en,zh_CN --force
cws materials translate --locales zh_CN,ja --force
cws materials sync --scaffold --write
cws materials locales
cws materials check
```

<p align="center">
  <img src="./docs/assets/listing-i18n.png" alt="多语言 Listing 目录" width="100%" />
</p>

## 配置与安全

密钥请放在**环境变量**或 `.env`（已忽略）。`cws.config.json` 中密钥字段建议留空。

详见 [docs/credentials.md](./docs/credentials.md) 与 [`.env.example`](./.env.example)。

```bash
cws pack --env dev --extension main
cws action-init   # 生成 GitHub Action 模板
```

## 给 AI Agent（主入口）

本仓库内置 [Agent Skill](./skills/chrome-store-cli/SKILL.md)，可在**任意扩展项目**中让 Cursor / Claude / Codex 按同一套发版流程工作。

### 安装 Skill

```bash
# A) skills.sh CLI（推荐，有助于 skills.sh 收录与排序）
npx skills add nickylin/chrome-store-cli -g -y

# B) 安装 CLI 之后
cws skill install

# C) 克隆本仓库后
npm run skill:install
```

安装到 `~/.cursor/skills/chrome-store-cli`（若存在则会同步到 `~/.agents/skills`）。

然后在任意扩展仓库说：「按 chrome-store-cli skill 发版」。

[![skills.sh](https://skills.sh/b/nickylin/chrome-store-cli)](https://skills.sh/nickylin/chrome-store-cli)

Skill 与 CLI **同仓维护**即可，不必单独拆库。npm 发布步骤见 [docs/npm-publish.md](./docs/npm-publish.md)。

## 开发

```bash
npm install
npm run build
npm test
npm run selftest
```

## 文档

- [凭据说明](./docs/credentials.md)
- [npm 发布](./docs/npm-publish.md)
- [路线图](./docs/roadmap.md)
- [配图资源](./docs/assets/README.md)
- [贡献指南](./CONTRIBUTING.md)
- [行为准则](./CODE_OF_CONDUCT.md)

## 许可证

[MIT](./LICENSE)
