import { Command } from 'commander';
import { registerCommands } from '../commands/index.js';
import { loadPlugins } from '../core/plugins.js';

export const VERSION = '1.3.3';

async function main(): Promise<void> {
  const program = new Command();

  program
    .name('cws')
    .description(
      'Unofficial browser-extension store CLI — Chrome, Firefox, Edge (checklist → prepare → pack → upload → publish)',
    )
    .version(VERSION)
    .option('--env <name>', 'Config environment overlay (dev/prod/...)')
    .option('--extension <name>', 'Extension profile name (monorepo)')
    .showHelpAfterError()
    .showSuggestionAfterError();

  registerCommands(program);
  await loadPlugins(program);

  program.addHelpText(
    'after',
    `
Examples:
  $ cws tutorial
  $ cws init && cws auth chrome
  $ cws materials generate
  $ cws materials translate --locales zh_CN
  $ cws materials check
  $ cws scan && cws preflight
  $ cws permissions --diff
  $ cws dashboard-fill
  $ cws policies list
  $ cws whatsnew && cws review-notes
  $ cws release --bump patch --env dev
  $ cws status --watch
  $ cws adapt firefox && cws firefox upload --dry-run
  $ cws list && cws all pack
  $ cws action-init

Disclaimer:
  This is an unofficial tool and is not affiliated with, endorsed by,
  or sponsored by Google, Mozilla, or Microsoft.
`,
  );

  await program.parseAsync(process.argv);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
