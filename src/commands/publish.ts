import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import {
  fetchStoreToken,
  publishExtension,
  uploadExtension,
} from '../core/uploader.js';
import { packExtension } from '../core/packager.js';
import {
  humanizePublishResult,
  humanizeUploadResult,
  printHumanResult,
} from '../core/results.js';
import type { PublishType } from '../types.js';
import { diagnoseStoreError, toErrorMessage } from '../utils/errors.js';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export function registerPublishCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('publish')
      .description('Submit the uploaded extension for publishing')
      .option(
        '-t, --target <type>',
        'Publish type: DEFAULT_PUBLISH | TRUSTED_TESTERS | STAGED_PUBLISH',
        'DEFAULT_PUBLISH',
      )
      .option(
        '--deploy-percentage <n>',
        'Initial rollout percentage (1-100)',
        (v) => Number(v),
      )
      .option('--upload', 'Pack + upload before publishing', false)
      .option('-z, --zip <path>', 'Zip path when using --upload')
      .option('--raw', 'Show full raw JSON response', false),
  ).action(
    async (options: {
      target?: string;
      deployPercentage?: number;
      upload?: boolean;
      zip?: string;
      raw?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runPublish(options);
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'publish');
        process.exitCode = 1;
      }
    },
  );
}

function normalizePublishType(raw: string): PublishType {
  const map: Record<string, PublishType> = {
    DEFAULT_PUBLISH: 'DEFAULT_PUBLISH',
    TRUSTED_TESTERS: 'TRUSTED_TESTERS',
    STAGED_PUBLISH: 'STAGED_PUBLISH',
    default: 'DEFAULT_PUBLISH',
    trustedTesters: 'TRUSTED_TESTERS',
    trusted_testers: 'TRUSTED_TESTERS',
  };
  const value = map[raw] ?? map[raw.toUpperCase()];
  if (!value) {
    throw new Error(
      `Invalid publish type "${raw}". Use DEFAULT_PUBLISH, TRUSTED_TESTERS, or STAGED_PUBLISH.`,
    );
  }
  return value;
}

async function runPublish(options: {
  target?: string;
  deployPercentage?: number;
  upload?: boolean;
  zip?: string;
  raw?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config } = await resolveConfig(options);
  const publishType = normalizePublishType(options.target ?? 'DEFAULT_PUBLISH');

  const spinner = ora('Authenticating...').start();
  try {
    const token = await fetchStoreToken(config);

    if (options.upload) {
      spinner.text = 'Packing & uploading...';
      const zipName = config.zipName ?? 'extension.zip';
      const zipPath = options.zip
        ? path.resolve(options.zip)
        : path.resolve(process.cwd(), zipName);

      if (!(await pathExists(zipPath)) || !options.zip) {
        await packExtension({
          sourceDir: config.sourceDir ?? './dist',
          outPath: zipPath,
          exclude: config.exclude,
        });
      }

      const uploadRes = await uploadExtension(config, zipPath, token);
      spinner.succeed('Upload complete');
      printHumanResult(humanizeUploadResult(uploadRes), {
        raw: uploadRes,
        showRaw: options.raw,
      });
      spinner.start(`Publishing (${publishType})...`);
    }

    spinner.text = `Publishing (${publishType})...`;
    const response = await publishExtension(
      config,
      publishType,
      token,
      options.deployPercentage,
    );
    spinner.succeed('Publish request submitted');
    logger.blank();
    printHumanResult(humanizePublishResult(response, publishType), {
      raw: response,
      showRaw: options.raw,
    });
  } catch (err) {
    spinner.fail('Publish failed');
    throw err;
  }
}
