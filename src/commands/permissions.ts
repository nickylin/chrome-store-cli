import path from 'node:path';
import chalk from 'chalk';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { analyzePermissions } from '../core/permissions.js';
import { diffPermissionsAgainstSnapshot } from '../core/perm-diff.js';
import { loadManifest } from '../utils/manifest.js';
import { logger } from '../utils/logger.js';

export function registerPermissionsCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('permissions')
      .description('Analyze manifest permissions and suggest justification copy')
      .option('--json', 'Output JSON', false)
      .option(
        '--diff',
        'Diff against last packed snapshot (.cws/last-manifest.json)',
        false,
      ),
  ).action(
    async (options: {
      json?: boolean;
      diff?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
        const manifest = await loadManifest(sourceDir);
        const items = analyzePermissions(manifest);

        if (options.diff) {
          const diff = await diffPermissionsAgainstSnapshot(
            config.sourceDir ?? './dist',
          );
          if (options.json) {
            console.log(JSON.stringify({ items, diff }, null, 2));
            return;
          }
          logger.title(`Permission diff — ${manifest.name ?? 'extension'}`);
          if (!diff.baseline) {
            logger.warn(
              'No baseline snapshot yet. Run `cws pack` to create `.cws/last-manifest.json`.',
            );
          } else {
            logger.dim(
              `Baseline: v${diff.baseline.version ?? '?'} @ ${diff.baseline.savedAt}`,
            );
          }
          if (diff.added.length) {
            logger.warn(`Added (${diff.added.length}): ${diff.added.join(', ')}`);
            logger.dim('New permissions usually need updated store justifications.');
          } else {
            logger.success('No new permissions since last pack');
          }
          if (diff.removed.length) {
            logger.info(`Removed: ${diff.removed.join(', ')}`);
          }
          if (diff.added.length) process.exitCode = 1;
          logger.blank();
        }

        if (options.json && !options.diff) {
          console.log(JSON.stringify(items, null, 2));
          return;
        }
        if (options.json && options.diff) return;

        logger.title(`Permissions — ${manifest.name ?? 'extension'}`);
        if (items.length === 0) {
          logger.info('No permissions declared.');
          return;
        }
        for (const item of items) {
          const color =
            item.risk === 'high'
              ? chalk.red
              : item.risk === 'medium'
                ? chalk.yellow
                : chalk.green;
          console.log(
            `\n${color(item.permission)} ${chalk.dim(`[${item.risk} / ${item.category}]`)}`,
          );
          console.log(`  ${item.recommendedJustification}`);
          if (item.notes) logger.dim(`  ${item.notes}`);
        }
        logger.blank();
        logger.info(
          'Tip: `cws prepare --permissions` · `cws permissions --diff` · `cws dashboard-fill`',
        );
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
