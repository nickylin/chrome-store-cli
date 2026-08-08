# chrome-store-cli 验收报告

**日期：** 2026-08-08  
**版本：** 1.2.0  
**范围：** 一期～三期 + DX 优化（含 v1.1 五项 + v1.2 高收益续作）  
**自测命令：** `npm run typecheck && npm test && npm run build && npm run selftest`

---

## 1. 结论

**可验收通过（本地能力 100%）。**  
Phase 1–3 + v1.1/v1.2 DX 优化均已落地并完成自动化自测（selftest **43/43**，unit **21**）。  
真实 Chrome / Firefox / Edge **线上发布**需提供正式商店凭据后做联调（自测中对缺凭据失败与 `--dry-run` 路径已覆盖）。

---

## 2. 功能对照

### 一期 MVP

| 能力 | 命令 | 状态 |
|---|---|---|
| 初始化配置 | `cws init` | ✅ |
| 上架检查清单 | `cws checklist` | ✅ |
| 生成商店材料 | `cws prepare` | ✅ |
| 智能打包 | `cws pack` | ✅ |
| Chrome 上传 | `cws upload` | ✅（需凭据） |
| Chrome 发布 | `cws publish` | ✅（需凭据） |
| 环境诊断 | `cws doctor` | ✅ |
| 配置读写 | `cws config` | ✅ |

### 二期

| 能力 | 命令 / 能力点 | 状态 |
|---|---|---|
| 审核/条目状态 | `cws status` | ✅ |
| 上传发布诊断 | `diagnoseStoreError` | ✅ |
| 自定义模板 + 多语言 | `prepare --locales` / `templatesDir` | ✅ |
| 权限分析文案 | `cws permissions` | ✅ |
| 拒审知识库 | `cws reject-help` | ✅ |
| GitHub Action | `cws action-init` | ✅ |
| 多环境 | `--env` / `environments` | ✅ |
| Monorepo 多扩展 | `--extension` / `init --monorepo` | ✅ |
| 密钥安全提示 | doctor + init 提示 | ✅ |

### 三期

| 能力 | 命令 / 能力点 | 状态 |
|---|---|---|
| Firefox 上传/发布 | `cws firefox *` | ✅（`--dry-run` 自测通过） |
| Edge 上传/发布 | `cws edge *` | ✅（`--dry-run` 自测通过） |
| 多商店同时发布 | `cws multi publish` | ✅ |
| 版本与 changelog | `cws version` | ✅ |
| 可视化报告 | `cws report` html/md/json | ✅ |
| 可选 AI 辅助 | `prepare --ai` | ✅（需 API Key） |
| 插件化 | `plugins` / `cws-plugins/` | ✅ |

### DX 优化（v1.1）

| 能力 | 命令 / 能力点 | 状态 |
|---|---|---|
| 发布前门禁 | `cws preflight` | ✅ |
| 上传/发布/状态人话化 | upload/publish/status 摘要 + next steps | ✅ |
| 图标/截图尺寸校验 | pack + checklist + doctor | ✅ |
| 凭证向导 | `cws auth` → `.env` | ✅ |
| 一键发版流水线 | `cws release` | ✅ |

### DX 续作（v1.2）

| 能力 | 命令 / 能力点 | 状态 |
|---|---|---|
| 静态模拟审核 | `cws scan`（并入 preflight） | ✅ |
| 权限 diff | `cws permissions --diff` | ✅ |
| What's new | `cws whatsnew` | ✅ |
| 审核备注草稿 | `cws review-notes` | ✅ |
| 多扩展 list/pack | `cws list` / `cws all pack` | ✅ |
| 多商店 adapt | `cws adapt firefox\|edge` | ✅ |
| 教程 | `cws tutorial` | ✅ |
| 状态轮询 | `cws status --watch` | ✅ |
| API 重试 | upload/publish/status backoff | ✅ |
| 审计日志 | `~/.cws/audit.log` | ✅ |
| 密钥进 git 检测 | doctor | ✅ |
| 更强 Action 模板 | PR preflight + tag publish | ✅ |

---

## 3. 自动化测试结果

| 套件 | 结果 |
|---|---|
| `tsc --noEmit` | ✅ 通过 |
| `vitest` | ✅ 14 files / 21 tests |
| `tsup` build | ✅ |
| `npm run selftest` | ✅ **43/43 PASS** |

详细用例见：[`tests/reports/latest-report.md`](../tests/reports/latest-report.md)

### Selftest 覆盖摘要

- init / config（含 firefox、edge 字段）
- prepare（含 `en,zh_CN`）
- permissions / checklist / doctor
- pack / version bump
- reject-help / action-init / report
- firefox/edge/multi `--dry-run`
- upload/publish/status 在无 Chrome OAuth 时的预期失败
- monorepo init

---

## 4. 验收人本地建议步骤

```bash
cd chrome-store-cli   # clone of this repository
npm install
npm run build
npm test
npm run selftest
node dist/bin/cws.js --help
```

可选真实联调（需凭据）：

```bash
export CWS_EXTENSION_ID=...
export CWS_PUBLISHER_ID=...
export CWS_CLIENT_ID=...
export CWS_CLIENT_SECRET=...
export CWS_REFRESH_TOKEN=...
cws doctor
cws pack && cws upload && cws publish --target TRUSTED_TESTERS
cws status
```

Firefox / Edge：

```bash
export CWS_FIREFOX_ADDON_ID=...
export CWS_FIREFOX_API_KEY=...
export CWS_FIREFOX_API_SECRET=...
cws firefox upload --dry-run
# 去掉 --dry-run 即真实调用
```

---

## 5. 已知边界

1. **真实商店 API**未在本机无凭据环境下联通验证；dry-run 与错误诊断已覆盖。  
2. Firefox listed 上传后通常直接进入审核，`firefox publish` 以状态确认为主。  
3. Edge API 字段可能随微软 Partner Center 变更，保留 `apiBaseUrl` / `accessTokenUrl` 可配置。  
4. AI 辅助为可选能力，默认关闭。  
5. 安装量等运营数据拉取依赖各商店开放 API，列为 post-1.0 follow-up。

---

## 6. 交付物清单

- 源码：`src/`（commands / core / stores / plugins）
- 模板：`templates/`（privacy/description/permissions/i18n/action/plugin）
- 文档：`README.md`、`docs/credentials.md`、`docs/roadmap.md`、本验收报告
- 开源基建：MIT、CONTRIBUTING、CoC、GitHub Issue/PR/CI/Release
- 自测：`scripts/selftest.mjs` → `tests/reports/latest-report.md`
