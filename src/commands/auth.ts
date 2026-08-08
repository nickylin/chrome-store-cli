import path from 'node:path';
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import prompts from 'prompts';
import type { Command } from 'commander';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

type Store = 'chrome' | 'firefox' | 'edge';

export function registerAuthCommand(program: Command): void {
  program
    .command('auth')
    .description('Interactive credential wizard (writes .env, not git-tracked secrets in config)')
    .argument('[store]', 'chrome | firefox | edge', 'chrome')
    .option('--print-env', 'Only print export lines (do not write files)', false)
    .option('--write-env <path>', 'Env file path', '.env')
    .option('-y, --yes', 'Accept defaults / non-interactive where possible', false)
    .action(
      async (
        storeArg: string,
        options: { printEnv?: boolean; writeEnv?: string; yes?: boolean },
      ) => {
        try {
          const store = normalizeStore(storeArg);
          await runAuth(store, options);
        } catch (err) {
          logger.error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
        }
      },
    );
}

function normalizeStore(raw: string): Store {
  const v = raw.toLowerCase();
  if (v === 'chrome' || v === 'firefox' || v === 'edge') return v;
  throw new Error(`Unknown store "${raw}". Use chrome, firefox, or edge.`);
}

async function runAuth(
  store: Store,
  options: { printEnv?: boolean; writeEnv?: string; yes?: boolean },
): Promise<void> {
  logger.title(`cws auth (${store})`);
  logger.dim('Prefer env vars over committing secrets. See docs/credentials.md');
  logger.blank();

  let pairs: Array<[string, string]> = [];

  if (store === 'chrome') {
    pairs = await promptChrome(options.yes);
  } else if (store === 'firefox') {
    pairs = await promptFirefox(options.yes);
  } else {
    pairs = await promptEdge(options.yes);
  }

  const filled = pairs.filter(([, v]) => Boolean(v));
  if (filled.length === 0) {
    logger.warn('No values entered.');
    return;
  }

  const exportLines = filled.map(([k, v]) => `export ${k}=${shellQuote(v)}`);
  const envLines = filled.map(([k, v]) => `${k}=${v}`);

  logger.blank();
  logger.info('Environment variables:');
  for (const line of exportLines) console.log(`  ${line}`);

  if (options.printEnv) {
    logger.blank();
    logger.success('Printed only (--print-env). Nothing written.');
    return;
  }

  const envPath = path.resolve(process.cwd(), options.writeEnv ?? '.env');
  await upsertEnvFile(envPath, envLines);
  logger.success(`Wrote credentials to ${envPath}`);
  logger.warn('Ensure .env is gitignored. Do not commit secrets.');
  logger.dim('Load with: `set -a && source .env && set +a` (bash) or use direnv.');
  logger.blank();
  logger.info('Verify with: `cws doctor`');
  if (store === 'chrome') {
    logger.dim('Docs: https://github.com/fregante/chrome-webstore-upload-keys');
  }
}

async function promptChrome(yes?: boolean): Promise<Array<[string, string]>> {
  if (yes) {
    return [
      ['CWS_EXTENSION_ID', process.env.CWS_EXTENSION_ID ?? ''],
      ['CWS_PUBLISHER_ID', process.env.CWS_PUBLISHER_ID ?? ''],
      ['CWS_CLIENT_ID', process.env.CWS_CLIENT_ID ?? ''],
      ['CWS_CLIENT_SECRET', process.env.CWS_CLIENT_SECRET ?? ''],
      ['CWS_REFRESH_TOKEN', process.env.CWS_REFRESH_TOKEN ?? ''],
    ];
  }

  const answers = await prompts(
    [
      {
        type: 'text',
        name: 'extensionId',
        message: 'Chrome extension ID',
        initial: process.env.CWS_EXTENSION_ID ?? '',
      },
      {
        type: 'text',
        name: 'publisherId',
        message: 'Chrome publisher ID (from dashboard URL)',
        initial: process.env.CWS_PUBLISHER_ID ?? '',
      },
      {
        type: 'text',
        name: 'clientId',
        message: 'OAuth client ID',
        initial: process.env.CWS_CLIENT_ID ?? '',
      },
      {
        type: 'password',
        name: 'clientSecret',
        message: 'OAuth client secret',
      },
      {
        type: 'password',
        name: 'refreshToken',
        message: 'OAuth refresh token',
      },
    ],
    { onCancel: () => process.exit(0) },
  );

  return [
    ['CWS_EXTENSION_ID', answers.extensionId ?? ''],
    ['CWS_PUBLISHER_ID', answers.publisherId ?? ''],
    ['CWS_CLIENT_ID', answers.clientId ?? ''],
    ['CWS_CLIENT_SECRET', answers.clientSecret ?? ''],
    ['CWS_REFRESH_TOKEN', answers.refreshToken ?? ''],
  ];
}

async function promptFirefox(yes?: boolean): Promise<Array<[string, string]>> {
  if (yes) {
    return [
      ['CWS_FIREFOX_ADDON_ID', process.env.CWS_FIREFOX_ADDON_ID ?? ''],
      ['CWS_FIREFOX_API_KEY', process.env.CWS_FIREFOX_API_KEY ?? ''],
      ['CWS_FIREFOX_API_SECRET', process.env.CWS_FIREFOX_API_SECRET ?? ''],
    ];
  }
  const answers = await prompts(
    [
      {
        type: 'text',
        name: 'addonId',
        message: 'Firefox addon ID (GUID or slug)',
        initial: process.env.CWS_FIREFOX_ADDON_ID ?? '',
      },
      {
        type: 'text',
        name: 'apiKey',
        message: 'AMO API key (JWT issuer)',
        initial: process.env.CWS_FIREFOX_API_KEY ?? '',
      },
      {
        type: 'password',
        name: 'apiSecret',
        message: 'AMO API secret',
      },
    ],
    { onCancel: () => process.exit(0) },
  );
  return [
    ['CWS_FIREFOX_ADDON_ID', answers.addonId ?? ''],
    ['CWS_FIREFOX_API_KEY', answers.apiKey ?? ''],
    ['CWS_FIREFOX_API_SECRET', answers.apiSecret ?? ''],
  ];
}

async function promptEdge(yes?: boolean): Promise<Array<[string, string]>> {
  if (yes) {
    return [
      ['CWS_EDGE_PRODUCT_ID', process.env.CWS_EDGE_PRODUCT_ID ?? ''],
      ['CWS_EDGE_CLIENT_ID', process.env.CWS_EDGE_CLIENT_ID ?? ''],
      ['CWS_EDGE_CLIENT_SECRET', process.env.CWS_EDGE_CLIENT_SECRET ?? ''],
      ['CWS_EDGE_TENANT_ID', process.env.CWS_EDGE_TENANT_ID ?? ''],
    ];
  }
  const answers = await prompts(
    [
      {
        type: 'text',
        name: 'productId',
        message: 'Edge product ID',
        initial: process.env.CWS_EDGE_PRODUCT_ID ?? '',
      },
      {
        type: 'text',
        name: 'clientId',
        message: 'Azure AD client ID',
        initial: process.env.CWS_EDGE_CLIENT_ID ?? '',
      },
      {
        type: 'password',
        name: 'clientSecret',
        message: 'Azure AD client secret',
      },
      {
        type: 'text',
        name: 'tenantId',
        message: 'Azure tenant ID',
        initial: process.env.CWS_EDGE_TENANT_ID ?? '',
      },
    ],
    { onCancel: () => process.exit(0) },
  );
  return [
    ['CWS_EDGE_PRODUCT_ID', answers.productId ?? ''],
    ['CWS_EDGE_CLIENT_ID', answers.clientId ?? ''],
    ['CWS_EDGE_CLIENT_SECRET', answers.clientSecret ?? ''],
    ['CWS_EDGE_TENANT_ID', answers.tenantId ?? ''],
  ];
}

function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_./:@+-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

async function upsertEnvFile(envPath: string, lines: string[]): Promise<void> {
  const map = new Map<string, string>();
  for (const line of lines) {
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    map.set(line.slice(0, idx), line.slice(idx + 1));
  }

  let existing = '';
  if (await pathExists(envPath)) {
    existing = await readFile(envPath, 'utf8');
  }

  const keys = new Set(map.keys());
  const kept = existing
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return true;
      const key = trimmed.split('=')[0];
      return !key || !keys.has(key);
    });

  const block = [
    '',
    `# chrome-store-cli auth (${new Date().toISOString().slice(0, 10)})`,
    ...[...map.entries()].map(([k, v]) => `${k}=${v}`),
    '',
  ];

  const next = [...kept, ...block].join('\n').replace(/\n{3,}/g, '\n\n');
  if (existing) {
    await writeFile(envPath, next.endsWith('\n') ? next : `${next}\n`, 'utf8');
  } else {
    await writeFile(envPath, next.trimStart(), 'utf8');
  }

  // Ensure .gitignore mentions .env (best-effort, non-fatal)
  const gi = path.resolve(process.cwd(), '.gitignore');
  if (await pathExists(gi)) {
    const text = await readFile(gi, 'utf8');
    if (!text.split(/\r?\n/).some((l) => l.trim() === '.env')) {
      await appendFile(gi, '\n# local secrets (chrome-store-cli)\n.env\n');
      logger.dim('Added .env to .gitignore');
    }
  }
}
