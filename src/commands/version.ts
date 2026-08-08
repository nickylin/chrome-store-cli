import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { bumpExtensionVersion } from '../core/versioning.js';
import { logger } from '../utils/logger.js';

export function registerVersionCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('version')
      .description('Bump extension manifest version and prepend changelog')
      .argument('[part]', 'major | minor | patch', 'patch')
      .option('--message <text>', 'Changelog entry message')
      .option('--dry-run', 'Show next version without writing', false),
  ).action(
    async (
      part: string,
      options: {
        message?: string;
        dryRun?: boolean;
        env?: string;
        extension?: string;
      },
    ) => {
      try {
        if (!['major', 'minor', 'patch'].includes(part)) {
          throw new Error('part must be major, minor, or patch');
        }
        const { config } = await resolveConfig(options);
        const result = await bumpExtensionVersion(
          config,
          part as 'major' | 'minor' | 'patch',
          { changelogEntry: options.message, dryRun: options.dryRun },
        );
        if (options.dryRun) {
          logger.info(`Would bump ${result.from} → ${result.to}`);
        } else {
          logger.success(`Bumped ${result.from} → ${result.to}`);
          logger.dim(`Updated ${result.manifestPath}`);
          logger.dim(`Changelog: ${config.changelogPath ?? './CHANGELOG.md'}`);
        }
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
