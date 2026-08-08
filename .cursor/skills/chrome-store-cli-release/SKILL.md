---
name: chrome-store-cli-release
description: >-
  Release and publish the chrome-store-cli npm package itself (nickylin/chrome-store-cli).
  Use when the user asks to bump version, tag a release, publish to npm, fix Release CI,
  rotate NPM_TOKEN, or deploy the next chrome-store-cli package version.
---

# chrome-store-cli — maintainer npm release

This skill is for **shipping chrome-store-cli to npm**, not for publishing browser extensions.
For extension store workflows, use the `chrome-store-cli` skill instead.

Repo: `nickylin/chrome-store-cli`  
Package: `chrome-store-cli` (`cws`)  
Docs: [docs/npm-publish.md](../../../docs/npm-publish.md)

## Fast path (default)

One-time auth is already done: GitHub secret `NPM_TOKEN` (granular + **Bypass 2FA**).

1. On clean `main`, bump:
   - `package.json` → `version`
   - `src/bin/cws.ts` → `VERSION` (keep in sync)
   - `CHANGELOG.md`
2. `npm test && npm run build`
3. Commit, tag, push:

```bash
git tag vX.Y.Z
git push origin main --tags
```

4. CI (`.github/workflows/release.yml`) will: test → build → `npm publish --access public --provenance` → GitHub Release.
5. Verify:

```bash
npm view chrome-store-cli version
npx chrome-store-cli@latest --help
```

Expected CI duration after tag push: about **1–2 minutes**.

## Do not

- Commit `.npmrc` or any npm token
- Paste tokens into git history or README
- Change `prepare` back to unconditional `npm run build` (breaks `npx` on install — see v1.3.1)
- Rely on classic npm login tokens for CI (need granular + Bypass 2FA)

## If publish fails with 403 / 2FA

Token lacks Bypass 2FA or write permission. Recreate granular token on npmjs.com, then:

```bash
gh secret set NPM_TOKEN -R nickylin/chrome-store-cli
gh workflow run   # or re-push tag / gh run rerun
```

## Optional Release assets

Not required. npm is the distribution channel. Optional later: attach `npm pack` `.tgz` for offline install. Skill installs via:

```bash
npx skills add nickylin/chrome-store-cli -g -y
cws skill install
```

## Privacy

- Prefer GitHub noreply for commit author/committer when releasing
- Do not put personal email in `package.json` `author`
