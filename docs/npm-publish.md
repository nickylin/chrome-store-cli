# Publishing to npm

Users install via:

```bash
npx chrome-store-cli --help
npm install -g chrome-store-cli
cws --help
```

## Fast path (already set up for this repo)

`NPM_TOKEN` (granular, **Bypass 2FA**, read-write) is stored in GitHub Actions secrets.
Tagging `v*` on `main` runs [.github/workflows/release.yml](../.github/workflows/release.yml): test → build → `npm publish` → GitHub Release.

```bash
git checkout main && git pull
# bump version in package.json + src/bin/cws.ts VERSION + CHANGELOG
npm test && npm run build
git add -A && git commit -m "Release vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
gh run watch -R nickylin/chrome-store-cli   # optional
npm view chrome-store-cli version
npx chrome-store-cli@latest --help
```

Typical time after push: **~1–2 minutes** (CI), not the first-time token/Cloudflare setup.

## One-time setup (only if token missing / rotated)

1. npmjs.com → Access Tokens → **Granular Access Token**
2. Required:
   - **Bypass two-factor authentication (2FA)** checked
   - Packages: **Read and write**
   - **All packages** (or at least `chrome-store-cli`)
3. Save to GitHub (do not commit the token):

```bash
gh secret set NPM_TOKEN -R nickylin/chrome-store-cli
```

## Checklist before tagging

- [ ] `package.json` `version` matches tag (`v1.3.1` ↔ `1.3.1`)
- [ ] `src/bin/cws.ts` `VERSION` matches
- [ ] `CHANGELOG.md` has an entry
- [ ] `npm test` / `npm run build` pass
- [ ] `prepare` stays as `node scripts/prepare.mjs` (must **not** force-build on registry installs)

## Manual publish (fallback)

```bash
npm ci && npm test && npm run build
# use a publish-capable token in env / userconfig — never paste into git
npm publish --access public
```

## Skill / agents

End users install the Agent Skill with:

```bash
npx skills add nickylin/chrome-store-cli -g -y
# or after CLI install:
cws skill install
```

Maintainers releasing **this** package: follow this doc or the in-repo skill
`.cursor/skills/chrome-store-cli-release/SKILL.md`.
