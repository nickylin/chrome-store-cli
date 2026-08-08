# chrome-store-cli

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![CI](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/nickylin/chrome-store-cli/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/chrome-store-cli.svg)](https://www.npmjs.com/package/chrome-store-cli)
[![license](https://img.shields.io/npm/l/chrome-store-cli.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/chrome-store-cli.svg)](./package.json)

<p align="center">
  <img src="./docs/assets/hero-zh.png" alt="chrome-store-cli 头图" width="100%" />
</p>

> 非官方命令行工具：面向 **Chrome 网上应用店**、**Firefox Add-ons**、**Microsoft Edge 扩展** 的发布与素材工作流。

**短命令：** `cws` · **版本：** 1.3.0

> **声明：** 本项目为非官方工具，与 Google、Mozilla、Microsoft 无隶属、背书或赞助关系。

<p align="center">
  <img src="./docs/assets/features.svg" alt="功能概览" width="100%" />
</p>

---

## 安装

```bash
npm install -g chrome-store-cli
# 或
npx chrome-store-cli --help
```

需要 **Node.js 18+**。可执行文件：`cws`、`chrome-store-cli`。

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
  <img src="./docs/assets/workflow.svg" alt="典型工作流" width="100%" />
</p>

多商店：

```bash
cws firefox upload --dry-run
cws edge publish --dry-run
cws multi publish --stores chrome,firefox,edge --dry-run
```

<p align="center">
  <img src="./docs/assets/multi-store.svg" alt="多商店发布" width="100%" />
</p>

## 命令速览

| 类别 | 命令 |
|------|------|
| 核心 | `init`、`doctor`、`checklist`、`prepare`、`pack`、`upload`、`publish`、`config` |
| 体验 | `preflight`、`auth`、`release`、`scan`、`status --watch`、`tutorial` |
| 素材 | `materials check/generate/translate/locales/sync` |
| 多商店 | `firefox *`、`edge *`、`multi publish`、`adapt` |
| 辅助 | `reject-help`、`whatsnew`、`review-notes`、`report` |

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
  <img src="./docs/assets/listing-i18n.svg" alt="多语言 Listing 目录" width="100%" />
</p>

## 配置与安全

密钥请放在**环境变量**或 `.env`（已忽略）。`cws.config.json` 中密钥字段建议留空。

详见 [docs/credentials.md](./docs/credentials.md) 与 [`.env.example`](./.env.example)。

```bash
cws pack --env dev --extension main
cws action-init   # 生成 GitHub Action 模板
```

## 给 AI Agent（Cursor Skill）

```bash
npm run skill:install
```

安装到 `~/.cursor/skills/chrome-store-cli`（并链接 Agents / Claude）。
在任意扩展仓库中，提到 Chrome 商店 / `cws` 发版即可触发该 Skill。

## 开发

```bash
npm install
npm run build
npm test
npm run selftest
```

## 文档

- [凭据说明](./docs/credentials.md)
- [路线图](./docs/roadmap.md)
- [配图资源](./docs/assets/README.md)
- [贡献指南](./CONTRIBUTING.md)
- [行为准则](./CODE_OF_CONDUCT.md)

## 许可证

[MIT](./LICENSE)
