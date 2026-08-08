import path from 'node:path';
import prompts from 'prompts';
import type { Command } from 'commander';
import {
  CONFIG_FILENAME,
  DEFAULT_CONFIG,
  configExists,
  flattenExtensionForInit,
  saveConfig,
} from '../core/config.js';
import type { CwsConfig } from '../types.js';
import { logger } from '../utils/logger.js';

export function registerInitCommand(program: Command): void {
  program
    .command('init')
    .description('Initialize cws.config.json in the current directory')
    .option('-y, --yes', 'Skip prompts and write defaults', false)
    .option('-f, --force', 'Overwrite existing config', false)
    .option('--monorepo', 'Include sample extensions map for monorepo', false)
    .action(async (options: { yes?: boolean; force?: boolean; monorepo?: boolean }) => {
      try {
        await runInit(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });
}

async function runInit(options: {
  yes?: boolean;
  force?: boolean;
  monorepo?: boolean;
}): Promise<void> {
  const cwd = process.cwd();

  if ((await configExists(cwd)) && !options.force) {
    logger.warn(`${CONFIG_FILENAME} already exists. Use --force to overwrite.`);
    return;
  }

  let answers: Partial<CwsConfig> = {};

  if (!options.yes) {
    answers = await prompts(
      [
        {
          type: 'text',
          name: 'extensionId',
          message: 'Chrome extension ID',
          initial: '',
        },
        {
          type: 'text',
          name: 'publisherId',
          message: 'Chrome publisher ID',
          initial: '',
        },
        {
          type: 'text',
          name: 'sourceDir',
          message: 'Built extension directory',
          initial: DEFAULT_CONFIG.sourceDir,
        },
        {
          type: 'text',
          name: 'zipName',
          message: 'Output zip filename',
          initial: DEFAULT_CONFIG.zipName,
        },
      ],
      {
        onCancel: () => {
          logger.warn('Init cancelled.');
          process.exit(0);
        },
      },
    );
  }

  const config = flattenExtensionForInit();
  config.extensionId = answers.extensionId ?? '';
  config.publisherId = answers.publisherId ?? '';
  config.sourceDir = answers.sourceDir ?? DEFAULT_CONFIG.sourceDir;
  config.zipName = answers.zipName ?? DEFAULT_CONFIG.zipName;

  if (options.monorepo) {
    config.defaultExtension = 'main';
    config.extensions = {
      main: {
        sourceDir: './packages/main/dist',
        zipName: 'main.zip',
        extensionId: config.extensionId,
      },
      helper: {
        sourceDir: './packages/helper/dist',
        zipName: 'helper.zip',
        extensionId: '',
      },
    };
  }

  const filepath = await saveConfig(config, cwd);
  logger.success(`Created ${path.relative(cwd, filepath)}`);
  logger.blank();
  logger.info('Next steps:');
  logger.dim('  1. Set OAuth / store credentials via env vars (see docs/credentials.md)');
  logger.dim('  2. Run `cws doctor`');
  logger.dim('  3. Run `cws checklist` then `cws prepare`');
  logger.blank();
  logger.warn(
    'Security: prefer env vars for secrets. Avoid committing clientSecret / refreshToken / API keys.',
  );
  logger.dim(
    'Optional local encryption: use your OS keychain or `age`/`sops` for secret files — never commit plaintext tokens.',
  );
}
