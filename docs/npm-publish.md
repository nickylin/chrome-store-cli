# Publishing to npm

Users install via:

```bash
npx chrome-store-cli --help
npm install -g chrome-store-cli
```

## One-time setup

1. Create an account at [npmjs.com](https://www.npmjs.com/signup)
2. Enable 2FA (recommended)
3. Create an access token:
   - npmjs.com → Access Tokens → **Granular Access Token**
   - Permission: **Read and write** for package `chrome-store-cli` (or all packages)
   - For CI publish with provenance, use a token that can publish
4. Add the token to GitHub Actions secrets:

```bash
gh secret set NPM_TOKEN -R nickylin/chrome-store-cli
# paste the token when prompted
```

5. Confirm locally (optional):

```bash
npm login
npm whoami
```

## Release a version

CI publishes on version tags (`v*`):

```bash
# ensure main is clean and green
git checkout main
git pull
npm version 1.3.0 --no-git-tag-version   # if bumping package.json manually
git add package.json package-lock.json
git commit -m "Release v1.3.0"
git tag v1.3.0
git push origin main --tags
```

Watch: https://github.com/nickylin/chrome-store-cli/actions

After success:

```bash
npm view chrome-store-cli version
npx chrome-store-cli@latest --version
```

## Manual publish (fallback)

```bash
npm ci
npm test
npm run build
npm publish --access public
```
