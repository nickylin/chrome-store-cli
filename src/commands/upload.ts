import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { packExtension } from '../core/packager.js';
import {
  humanizeUploadResult,
  printHumanResult,
} from '../core/results.js';
import { uploadExtension } from '../core/uploader.js';
import { diagnoseStoreError, toErrorMessage } from '../utils/errors.js';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';
import type { CwsConfig } from '../types.js';

export function registerUploadCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('upload')
      .description('Upload an extension zip to the Chrome Web Store')
      .option('-z, --zip <path>', 'Path to an existing zip (skip packing)')
      .option('-s, --source <dir>', 'Source directory to pack before upload')
      .option('--pack', 'Force pack from sourceDir before upload', false)
      .option('--raw', 'Show full raw JSON response', false),
  ).action(
    async (options: {
      zip?: string;
      source?: string;
      pack?: boolean;
      raw?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runUpload(options);
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'upload');
        process.exitCode = 1;
      }
    },
  );
}

async function resolveZipPath(
  config: CwsConfig,
  options: { zip?: string; source?: string; pack?: boolean },
): Promise<string> {
  if (options.zip) return path.resolve(options.zip);

  const zipName = config.zipName ?? 'extension.zip';
  const defaultZip = path.resolve(process.cwd(), zipName);
  const shouldPack =
    options.pack || options.source || !(await pathExists(defaultZip));

  if (shouldPack) {
    const sourceDir = options.source ?? config.sourceDir ?? './dist';
    const spinner = ora('Packing before upload...').start();
    try {
      const result = await packExtension({
        sourceDir,
        outPath: defaultZip,
        exclude: config.exclude,
      });
      spinner.succeed(`Packed → ${result.zipPath}`);
      return result.zipPath;
    } catch (err) {
      spinner.fail('Pack failed');
      throw err;
    }
  }

  return defaultZip;
}

async function runUpload(options: {
  zip?: string;
  source?: string;
  pack?: boolean;
  raw?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config } = await resolveConfig(options);
  const zipPath = await resolveZipPath(config, options);

  if (!(await pathExists(zipPath))) {
    throw new Error(`Zip not found: ${zipPath}. Run \`cws pack\` first.`);
  }

  const spinner = ora(`Uploading ${zipPath}...`).start();
  try {
    const response = await uploadExtension(config, zipPath);
    spinner.succeed('Upload complete');
    logger.blank();
    printHumanResult(humanizeUploadResult(response), {
      raw: response,
      showRaw: options.raw,
    });
  } catch (err) {
    spinner.fail('Upload failed');
    throw err;
  }
}
