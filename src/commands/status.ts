import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import {
  humanizeStatusResult,
  printHumanResult,
} from '../core/results.js';
import { getExtensionStatus } from '../core/uploader.js';
import { getFirefoxStatus } from '../core/stores/firefox.js';
import { getEdgeStatus } from '../core/stores/edge.js';
import { diagnoseStoreError, toErrorMessage } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const TERMINAL =
  /publish|live|public|reject|fail|taken.?down|removed|canceled|cancelled/i;

export function registerStatusCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('status')
      .description('Show store item / review status (chrome|firefox|edge)')
      .option('-s, --store <name>', 'Store: chrome, firefox, edge, all', 'chrome')
      .option('--json', 'Print raw JSON', false)
      .option('--raw', 'Include raw JSON after human summary', false)
      .option('--watch', 'Poll until terminal status or timeout', false)
      .option(
        '--interval <sec>',
        'Watch poll interval seconds',
        (v) => Number(v),
        30,
      )
      .option(
        '--timeout <sec>',
        'Watch timeout seconds',
        (v) => Number(v),
        1800,
      ),
  ).action(
    async (options: {
      store?: string;
      json?: boolean;
      raw?: boolean;
      watch?: boolean;
      interval?: number;
      timeout?: number;
      env?: string;
      extension?: string;
    }) => {
      try {
        if (options.watch) {
          await watchStatus(options);
        } else {
          await runStatus(options);
        }
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'status');
        process.exitCode = 1;
      }
    },
  );
}

async function fetchOne(
  store: 'chrome' | 'firefox' | 'edge',
  config: Awaited<ReturnType<typeof resolveConfig>>['config'],
): Promise<unknown> {
  if (store === 'chrome') return getExtensionStatus(config);
  if (store === 'firefox') return getFirefoxStatus(config);
  return getEdgeStatus(config);
}

function statusBlob(data: unknown): string {
  if (!data || typeof data !== 'object') return String(data ?? '');
  const obj = data as Record<string, unknown>;
  return [
    obj.status,
    obj.publishStatus,
    obj.itemStatus,
    obj.reviewState,
    obj.uploadState,
  ]
    .filter(Boolean)
    .join(' ');
}

async function runStatus(options: {
  store?: string;
  json?: boolean;
  raw?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config } = await resolveConfig(options);
  const store = (options.store ?? 'chrome').toLowerCase();
  const stores =
    store === 'all'
      ? (['chrome', 'firefox', 'edge'] as const)
      : [store as 'chrome' | 'firefox' | 'edge'];

  const payload: Record<string, unknown> = {};

  for (const s of stores) {
    const spinner = options.json ? null : ora(`Fetching ${s} status...`).start();
    try {
      const data = await fetchOne(s, config);
      payload[s] = data;
      spinner?.succeed(`${s} status fetched`);
      if (!options.json) {
        printHumanResult(humanizeStatusResult(s, data), {
          raw: data,
          showRaw: options.raw,
        });
      }
    } catch (err) {
      spinner?.fail(`${s} status failed`);
      payload[s] = { error: toErrorMessage(err) };
      if (!options.json) {
        logger.error(`[${s}] ${toErrorMessage(err)}`);
        diagnoseStoreError(err, `${s} status`);
      }
      process.exitCode = 1;
    }
  }

  if (options.json) {
    console.log(JSON.stringify(payload, null, 2));
  }
}

async function watchStatus(options: {
  store?: string;
  raw?: boolean;
  interval?: number;
  timeout?: number;
  env?: string;
  extension?: string;
}): Promise<void> {
  const store = (options.store ?? 'chrome').toLowerCase();
  if (store === 'all') {
    throw new Error('--watch supports a single store (chrome|firefox|edge)');
  }
  const { config } = await resolveConfig(options);
  const intervalMs = Math.max(5, options.interval ?? 30) * 1000;
  const timeoutMs = Math.max(intervalMs, (options.timeout ?? 1800) * 1000);
  const started = Date.now();

  logger.title(`Watching ${store} status`);
  logger.dim(`interval=${intervalMs / 1000}s timeout=${timeoutMs / 1000}s`);

  while (Date.now() - started < timeoutMs) {
    try {
      const data = await fetchOne(store as 'chrome' | 'firefox' | 'edge', config);
      const human = humanizeStatusResult(store, data);
      console.log(`[${new Date().toISOString()}] ${human.summary}`);
      const blob = statusBlob(data);
      if (TERMINAL.test(blob) || TERMINAL.test(human.summary)) {
        printHumanResult(human, { raw: data, showRaw: options.raw });
        logger.success('Reached terminal-looking status — stop watching.');
        return;
      }
    } catch (err) {
      logger.warn(`Poll failed: ${toErrorMessage(err)}`);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }

  logger.warn('Watch timed out. Run `cws status` again later.');
  process.exitCode = 1;
}
