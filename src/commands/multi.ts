import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { packExtension } from '../core/packager.js';
import {
  fetchStoreToken,
  publishExtension,
  uploadExtension,
} from '../core/uploader.js';
import { uploadFirefoxAddon, publishFirefoxAddon } from '../core/stores/firefox.js';
import { uploadEdgeAddon, publishEdgeAddon } from '../core/stores/edge.js';
import type { MultiPublishResult, StoreName } from '../types.js';
import { toErrorMessage } from '../utils/errors.js';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export function registerMultiCommand(program: Command): void {
  const multi = program.command('multi').description('Multi-store operations');

  addGlobalOptions(
    multi
      .command('publish')
      .description('Pack once and publish to multiple stores')
      .option(
        '-s, --stores <list>',
        'Comma-separated: chrome,firefox,edge',
        'chrome,firefox,edge',
      )
      .option('-z, --zip <path>', 'Use existing zip')
      .option('--dry-run', 'Plan only (still packs unless --zip provided)', false)
      .option('--skip-pack', 'Do not pack; require --zip or existing zipName', false),
  ).action(
    async (options: {
      stores?: string;
      zip?: string;
      dryRun?: boolean;
      skipPack?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runMultiPublish(options);
      } catch (err) {
        logger.error(toErrorMessage(err));
        process.exitCode = 1;
      }
    },
  );
}

async function runMultiPublish(options: {
  stores?: string;
  zip?: string;
  dryRun?: boolean;
  skipPack?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config } = await resolveConfig(options);
  const stores = (options.stores ?? 'chrome,firefox,edge')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean) as StoreName[];

  const zipPath = options.zip
    ? path.resolve(options.zip)
    : path.resolve(process.cwd(), config.zipName ?? 'extension.zip');

  if (!options.skipPack && !options.zip) {
    const spinner = ora('Packing once for all stores...').start();
    await packExtension({
      sourceDir: config.sourceDir ?? './dist',
      outPath: zipPath,
      exclude: config.exclude,
    });
    spinner.succeed(`Packed → ${zipPath}`);
  } else if (!(await pathExists(zipPath))) {
    throw new Error(`Zip not found: ${zipPath}`);
  }

  const results: MultiPublishResult[] = [];

  for (const store of stores) {
    const spinner = ora(`[${store}] uploading & publishing...`).start();
    try {
      if (store === 'chrome') {
        if (options.dryRun) {
          results.push({
            store,
            ok: true,
            message: 'dry-run: would upload+publish to Chrome Web Store',
            detail: { zipPath },
          });
        } else {
          const token = await fetchStoreToken(config);
          const upload = await uploadExtension(config, zipPath, token);
          const publish = await publishExtension(config, 'DEFAULT_PUBLISH', token);
          results.push({
            store,
            ok: true,
            message: 'uploaded and publish submitted',
            detail: { upload, publish },
          });
        }
      } else if (store === 'firefox') {
        const upload = await uploadFirefoxAddon(config, {
          zipPath,
          dryRun: options.dryRun,
        });
        const publish = await publishFirefoxAddon(config, { dryRun: options.dryRun });
        results.push({
          store,
          ok: true,
          message: options.dryRun ? 'dry-run ok' : 'uploaded / status checked',
          detail: { upload, publish },
        });
      } else if (store === 'edge') {
        const upload = await uploadEdgeAddon(config, {
          zipPath,
          dryRun: options.dryRun,
        });
        const publish = await publishEdgeAddon(config, { dryRun: options.dryRun });
        results.push({
          store,
          ok: true,
          message: options.dryRun ? 'dry-run ok' : 'uploaded and publish submitted',
          detail: { upload, publish },
        });
      } else {
        throw new Error(`Unknown store: ${store}`);
      }
      spinner.succeed(`[${store}] ok`);
    } catch (err) {
      spinner.fail(`[${store}] failed`);
      results.push({
        store,
        ok: false,
        message: toErrorMessage(err),
      });
      process.exitCode = 1;
    }
  }

  logger.blank();
  logger.title('multi publish summary');
  for (const r of results) {
    if (r.ok) logger.success(`${r.store}: ${r.message}`);
    else logger.error(`${r.store}: ${r.message}`);
  }
  console.log(JSON.stringify(results, null, 2));
}
