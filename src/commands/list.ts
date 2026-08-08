import path from 'node:path';
import chalk from 'chalk';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { listExtensions, loadConfig } from '../core/config.js';
import { packExtension } from '../core/packager.js';
import { pathExists } from '../utils/fs.js';
import { loadManifest } from '../utils/manifest.js';
import { logger } from '../utils/logger.js';

export function registerListCommand(program: Command): void {
  program
    .command('list')
    .description('List monorepo extension profiles and basic status')
    .option('--json', 'JSON output', false)
    .action(async (options: { json?: boolean }) => {
      try {
        const { config } = await loadConfig();
        const names = listExtensions(config);
        if (!names.length) {
          const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
          const row = await describeProfile('default', sourceDir, config.zipName);
          if (options.json) {
            console.log(JSON.stringify([row], null, 2));
            return;
          }
          logger.title('Extensions');
          printRow(row, true);
          logger.dim('Tip: `cws init --monorepo` to manage multiple packages');
          return;
        }

        const rows = [];
        for (const name of names) {
          const { config: cfg } = await resolveConfig({ extension: name });
          const sourceDir = path.resolve(process.cwd(), cfg.sourceDir ?? './dist');
          rows.push({
            ...(await describeProfile(name, sourceDir, cfg.zipName)),
            default: config.defaultExtension === name,
          });
        }

        if (options.json) {
          console.log(JSON.stringify(rows, null, 2));
          return;
        }
        logger.title('Extensions');
        for (const row of rows) printRow(row, row.default);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  const all = program
    .command('all')
    .description('Run an action across all extension profiles');

  addGlobalOptions(
    all
      .command('pack')
      .description('Pack every extension profile')
      .option('--dry-run', 'Dry-run pack only', false),
  ).action(async (options: { dryRun?: boolean; env?: string }) => {
    try {
      const { config } = await loadConfig({ env: options.env });
      const names = listExtensions(config);
      if (!names.length) {
        logger.warn('No extensions map — packing default sourceDir once');
        await packExtension({
          sourceDir: config.sourceDir ?? './dist',
          outPath: path.resolve(process.cwd(), config.zipName ?? 'extension.zip'),
          exclude: config.exclude,
          dryRun: options.dryRun,
        });
        return;
      }
      for (const name of names) {
        const { config: cfg } = await resolveConfig({
          env: options.env,
          extension: name,
        });
        logger.title(`Pack ${name}`);
        await packExtension({
          sourceDir: cfg.sourceDir ?? './dist',
          outPath: path.resolve(process.cwd(), cfg.zipName ?? `${name}.zip`),
          exclude: cfg.exclude,
          dryRun: options.dryRun,
        });
      }
      logger.success(`Packed ${names.length} extension(s)`);
    } catch (err) {
      logger.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    }
  });
}

async function describeProfile(
  name: string,
  sourceDir: string,
  zipName?: string,
): Promise<{
  name: string;
  sourceDir: string;
  zipName: string;
  ready: boolean;
  version?: string;
  extensionName?: string;
}> {
  const ready = await pathExists(path.join(sourceDir, 'manifest.json'));
  let version: string | undefined;
  let extensionName: string | undefined;
  if (ready) {
    try {
      const m = await loadManifest(sourceDir);
      version = m.version;
      extensionName = m.name;
    } catch {
      /* ignore */
    }
  }
  return {
    name,
    sourceDir,
    zipName: zipName ?? `${name}.zip`,
    ready,
    version,
    extensionName,
  };
}

function printRow(
  row: {
    name: string;
    sourceDir: string;
    zipName: string;
    ready: boolean;
    version?: string;
    extensionName?: string;
    default?: boolean;
  },
  isDefault?: boolean,
): void {
  const mark = row.ready ? chalk.green('✔') : chalk.yellow('○');
  const def = isDefault ? chalk.dim(' (default)') : '';
  console.log(
    `  ${mark} ${chalk.bold(row.name)}${def}  ${row.extensionName ?? '-'}@${row.version ?? '?'}`,
  );
  logger.dim(`      ${row.sourceDir} → ${row.zipName}`);
}
