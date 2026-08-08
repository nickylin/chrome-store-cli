import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { packExtension } from '../core/packager.js';
import { logger } from '../utils/logger.js';

export function registerPackCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('pack')
      .description('Pack the extension into a zip (with exclude rules + manifest checks)')
      .option('-o, --out <path>', 'Output zip path')
      .option('-s, --source <dir>', 'Source directory containing manifest.json')
      .option('--dry-run', 'List files that would be packed without writing a zip', false),
  ).action(
    async (options: {
      out?: string;
      source?: string;
      dryRun?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runPack(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}

async function runPack(options: {
  out?: string;
  source?: string;
  dryRun?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config, env, extension } = await resolveConfig(options);
  if (env || extension) {
    logger.dim(
      `Using${env ? ` env=${env}` : ''}${extension ? ` extension=${extension}` : ''}`,
    );
  }
  const sourceDir = options.source ?? config.sourceDir ?? './dist';
  const zipName = config.zipName ?? 'extension.zip';
  const outPath = options.out
    ? path.resolve(options.out)
    : path.resolve(
        process.cwd(),
        zipName.endsWith('.zip') ? zipName : `${zipName}.zip`,
      );

  const spinner = ora(
    options.dryRun ? 'Scanning files...' : 'Packing extension...',
  ).start();

  try {
    const result = await packExtension({
      sourceDir,
      outPath,
      exclude: config.exclude,
      dryRun: options.dryRun,
    });
    spinner.succeed(
      options.dryRun
        ? `Dry run complete (${result.fileCount} files)`
        : `Packed ${result.manifest.name}@${result.manifest.version}`,
    );
  } catch (err) {
    spinner.fail('Pack failed');
    throw err;
  }
}
