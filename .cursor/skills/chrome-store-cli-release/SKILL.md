---
name: chrome-store-cli-release
description: >-
  Release nickylin/chrome-store-cli to npm. Prefer the generic npm-publish skill
  for process; use this for repo-specific paths (VERSION file, changelog).
  Use when publishing chrome-store-cli itself.
---

# chrome-store-cli npm release (thin overlay)

For the **generic** npm publish process (any project), follow the personal skill
`npm-publish` (`~/.cursor/skills/npm-publish/SKILL.md`).

## Repo-specific extras

- Sync `package.json` `version` **and** `src/bin/cws.ts` `VERSION`
- Update `CHANGELOG.md`
- Workflow: `.github/workflows/release.yml` (already present)
- Docs: `docs/npm-publish.md`
- Do not regress `prepare` to unconditional `npm run build` (breaks registry `npx`)

Then: tag `vX.Y.Z` → `git push --tags` → verify `npm view chrome-store-cli version`.
