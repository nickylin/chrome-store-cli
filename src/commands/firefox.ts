import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { packExtension } from '../core/packager.js';
import {
  publishFirefoxAddon,
  uploadFirefoxAddon,
} from '../core/stores/firefox.js';
import { diagnoseStoreError, toErrorMessage } from '../utils/errors.js';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export function registerFirefoxCommand(program: Command): void {
  const firefox = program
    .command('firefox')
    .description('Firefox Add-ons (AMO) upload / publish');

  addGlobalOptions(
    firefox
      .command('upload')
      .description('Upload a package to Mozilla Add-ons')
      .option('-z, --zip <path>', 'Existing zip path')
      .option('--channel <name>', 'listed | unlisted')
      .option('--dry-run', 'Print request plan without calling API', false)
      .option('--pack', 'Pack from sourceDir before upload', false),
  ).action(
    async (options: {
      zip?: string;
      channel?: 'listed' | 'unlisted';
      dryRun?: boolean;
      pack?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        const zipPath = await resolveZip(config.sourceDir, config.zipName, options);
        const spinner = ora(
          options.dryRun ? 'Planning Firefox upload...' : 'Uploading to Firefox...',
        ).start();
        const result = await uploadFirefoxAddon(config, {
          zipPath,
          dryRun: options.dryRun,
          channel: options.channel,
        });
        spinner.succeed(options.dryRun ? 'Dry run complete' : 'Firefox upload complete');
        console.log(JSON.stringify(result, null, 2));
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'firefox upload');
        process.exitCode = 1;
      }
    },
  );

  addGlobalOptions(
    firefox
      .command('publish')
      .description('Check / finalize Firefox listing (listed uploads go to review on upload)')
      .option('--dry-run', 'Print request plan without calling API', false)
      .option('--upload', 'Upload first', false)
      .option('-z, --zip <path>', 'Zip when using --upload')
      .option('--channel <name>', 'listed | unlisted'),
  ).action(
    async (options: {
      dryRun?: boolean;
      upload?: boolean;
      zip?: string;
      channel?: 'listed' | 'unlisted';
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
          const up = await uploadFirefoxAddon(config, {
            zipPath,
            dryRun: options.dryRun,
            channel: options.channel,
          });
          logger.success('Upload step done');
          console.log(JSON.stringify(up, null, 2));
        }
        const spinner = ora('Firefox publish/status...').start();
        const result = await publishFirefoxAddon(config, { dryRun: options.dryRun });
        spinner.succeed('Firefox publish/status complete');
        console.log(JSON.stringify(result, null, 2));
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'firefox publish');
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
