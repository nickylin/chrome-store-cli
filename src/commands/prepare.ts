import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import {
  prepareTemplates,
  type PrepareTarget,
} from '../core/templates/index.js';
import { logger } from '../utils/logger.js';

export function registerPrepareCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('prepare')
      .description('Generate privacy policy, store description, and permission docs')
      .option('--privacy', 'Generate privacy policy only')
      .option('--description', 'Generate store description only')
      .option('--permissions', 'Generate permissions justification only')
      .option('--locales <list>', 'Comma-separated locales (e.g. en,zh_CN)')
      .option('--ai', 'Optionally enhance drafts via configured AI provider', false)
      .option('-f, --force', 'Overwrite existing files', false),
  ).action(
    async (options: {
      privacy?: boolean;
      description?: boolean;
      permissions?: boolean;
      locales?: string;
      ai?: boolean;
      force?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runPrepare(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}

async function runPrepare(options: {
  privacy?: boolean;
  description?: boolean;
  permissions?: boolean;
  locales?: string;
  ai?: boolean;
  force?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config } = await resolveConfig(options);

  const selected: PrepareTarget[] = [];
  if (options.privacy) selected.push('privacy');
  if (options.description) selected.push('description');
  if (options.permissions) selected.push('permissions');

  const targets: PrepareTarget[] =
    selected.length > 0
      ? selected
      : ['privacy', 'description', 'permissions'];

  const locales = options.locales
    ? options.locales.split(',').map((s) => s.trim()).filter(Boolean)
    : undefined;

  const results = await prepareTemplates(config, targets, {
    force: options.force,
    locales,
    ai: options.ai,
  });

  for (const result of results) {
    const localeTag = result.locale ? ` [${result.locale}]` : '';
    if (result.skipped) {
      logger.warn(
        `Skipped ${result.target}${localeTag}: ${result.path} — use --force to overwrite`,
      );
    } else {
      logger.success(`Created ${result.target}${localeTag}: ${result.path}`);
    }
  }

  logger.blank();
  logger.info('Review and customize the generated files before publishing.');
  logger.dim('Custom templates: set templatesDir in config. Locales write under store/<locale>/.');
}
