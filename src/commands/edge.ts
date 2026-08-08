import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { packExtension } from '../core/packager.js';
import { publishEdgeAddon, uploadEdgeAddon } from '../core/stores/edge.js';
import { diagnoseStoreError, toErrorMessage } from '../utils/errors.js';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export function registerEdgeCommand(program: Command): void {
  const edge = program
    .command('edge')
    .description('Microsoft Edge Add-ons upload / publish');

  addGlobalOptions(
    edge
      .command('upload')
      .description('Upload a package to Edge Add-ons')
      .option('-z, --zip <path>', 'Existing zip path')
      .option('--dry-run', 'Print request plan without calling API', false)
      .option('--pack', 'Pack from sourceDir before upload', false),
  ).action(
    async (options: {
      zip?: string;
      dryRun?: boolean;
      pack?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        const zipPath = await resolveZip(config.sourceDir, config.zipName, options);
        const spinner = ora(
          options.dryRun ? 'Planning Edge upload...' : 'Uploading to Edge...',
        ).start();
        const result = await uploadEdgeAddon(config, {
          zipPath,
          dryRun: options.dryRun,
        });
        spinner.succeed(options.dryRun ? 'Dry run complete' : 'Edge upload complete');
        console.log(JSON.stringify(result, null, 2));
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'edge upload');
        process.exitCode = 1;
      }
    },
  );

  addGlobalOptions(
    edge
      .command('publish')
      .description('Submit Edge draft package for publishing')
      .option('--dry-run', 'Print request plan without calling API', false)
      .option('--upload', 'Upload first', false)
      .option('-z, --zip <path>', 'Zip when using --upload')
      .option('--notes <text>', 'Submission notes'),
  ).action(
    async (options: {
      dryRun?: boolean;
      upload?: boolean;
      zip?: string;
      notes?: string;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        if (options.upload) {
          const zipPath = await resolveZip(config.sourceDir, config.zipName, {
            ...options,
            pack: true,
          });
          const up = await uploadEdgeAddon(config, {
            zipPath,
            dryRun: options.dryRun,
          });
          logger.success('Upload step done');
          console.log(JSON.stringify(up, null, 2));
        }
        const spinner = ora('Publishing to Edge...').start();
        const result = await publishEdgeAddon(config, {
          dryRun: options.dryRun,
          notes: options.notes,
        });
        spinner.succeed(options.dryRun ? 'Dry run complete' : 'Edge publish submitted');
        console.log(JSON.stringify(result, null, 2));
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'edge publish');
        process.exitCode = 1;
      }
    },
  );
}

async function resolveZip(
  sourceDir: string | undefined,
  zipName: string | undefined,
  options: { zip?: string; pack?: boolean },
): Promise<string> {
  if (options.zip) return path.resolve(options.zip);
  const out = path.resolve(process.cwd(), zipName ?? 'extension.zip');
  if (options.pack || !(await pathExists(out))) {
    await packExtension({
      sourceDir: sourceDir ?? './dist',
      outPath: out,
    });
  }
  return out;
}
