# Contributing to chrome-store-cli

Thanks for your interest in contributing! This project aims to be a friendly,
unofficial CLI for Chrome Web Store publishing workflows.

## Development setup

```bash
git clone https://github.com/nickylin/chrome-store-cli.git
cd chrome-store-cli
npm install
npm run build
node dist/bin/cws.js --help
```

## Scripts

| Command | Description |
|---|---|
| `npm run build` | Bundle CLI with tsup |
| `npm run dev` | Watch mode |
| `npm test` | Run vitest |
| `npm run typecheck` | TypeScript noEmit check |

## Project structure

```
src/
  bin/cws.ts          # CLI entry
  commands/           # commander command modules
  core/               # config, packager, uploader, checklist, templates
  utils/              # shared helpers
  types.ts
templates/            # default prepare templates
docs/                 # additional documentation
```

## Adding a command

1. Create `src/commands/<name>.ts` exporting `registerXCommand(program)`
2. Register it in `src/commands/index.ts`
3. Keep Phase 2/3 features behind clear stubs in `future.ts` until implemented
4. Add tests where practical
5. Update README command list / CHANGELOG

## Checklist & template contributions

We especially welcome:

- New checklist items (`src/core/checklist/items.ts`)
- Better default templates (`templates/`)
- Clearer credential docs (`docs/credentials.md`)
- Rejection-help knowledge (Phase 2)

## Pull requests

- Keep PRs focused
- Include a short summary and test plan
- Do not commit secrets, zip artifacts, or `node_modules`
- Ensure `npm run build` and `npm test` pass

## Code of Conduct

By participating, you agree to uphold our [Code of Conduct](./CODE_OF_CONDUCT.md).

## License

Contributions are licensed under MIT.
